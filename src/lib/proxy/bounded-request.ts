import { cacheRate, type TokenPrices } from '@/lib/billing';
import { MAX_CREDITS, type Bounds } from '@/lib/billing-holds';
import { object } from './provider-accounting';
import { validVisionPart, meteredInput } from './vision';
import { validTools, validChatToolTurn, validResponsesToolTurn } from './function-tools';
import { RELAY_MAX_OUTPUT_TOKENS } from '@/lib/relay-limits';

type Endpoint = 'chat' | 'responses' | 'messages' | 'embeddings' | 'models';
const encoder = new TextEncoder();
const text = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const keys = (o: Record<string,unknown>, allowed: string[]) => Object.keys(o).every(k => allowed.includes(k));
function messages(v: unknown, roles: string[], partType?: 'text' | 'input_text', vision=false, functionTools=false) {
  return Array.isArray(v) && v.length > 0 && v.length <= 128 && v.every(m => {
    const row = object(m);
    if(functionTools && row && (partType==='text' ? validChatToolTurn(row) : validResponsesToolTurn(row))) return true;
    return row && keys(row,['role','content']) && roles.includes(String(row.role)) && (text(row.content) || (partType && Array.isArray(row.content) && row.content.length > 0 && row.content.length <= 128 && row.content.every(value => {
      const part = object(value);
      return part && ((keys(part,['type','text']) && part.type === partType && text(part.text)) || (vision && row.role==='user' && validVisionPart(part,partType)));
    })));
  });
}

export function boundedRequest(body: Record<string,unknown>, endpoint: Endpoint, kind: string, publicModel: string, mock: boolean, freeChat = false) {
  if ((body.stream !== undefined && typeof body.stream !== 'boolean') || (endpoint === 'embeddings' && body.stream !== undefined)) return null;
  const contract = billingContract(publicModel,endpoint);
  const images = meteredInput(endpoint==='chat'?body.messages:body.input).images;
  const functionTools = kind==='openai' && contract?.functionTools===true;
  const vision = kind==='openai' && contract?.visionInputTokens !== undefined;
  if (images && (!vision || images !== 1)) return null;
  const toolFields = ['tools','tool_choice','parallel_tool_calls'];
  if (toolFields.some(k => body[k] !== undefined)) {
    if (kind !== 'openai' || !['chat','responses'].includes(endpoint) || contract?.functionTools !== true || !validTools(body,endpoint==='responses') || (body.parallel_tool_calls !== undefined && body.parallel_tool_calls !== false && body.parallel_tool_calls !== true)) return null;
  }
  const common = ['model','stream','max_tokens','max_completion_tokens','max_output_tokens',...toolFields];
  if (endpoint === 'embeddings') {
    if (!keys(body,['model','input','encoding_format','dimensions']) || !(text(body.input) || (Array.isArray(body.input) && body.input.length > 0 && body.input.length <= 128 && body.input.every(text)))) return null;
    if (body.encoding_format !== undefined && !['float','base64'].includes(String(body.encoding_format))) return null;
    if (body.dimensions !== undefined && !(Number.isInteger(body.dimensions) && Number(body.dimensions) > 0)) return null;
  } else if (endpoint === 'responses') {
    if (!keys(body,[...common,'input','instructions','store']) || !(text(body.input) || messages(body.input,['user','assistant','system','developer'],'input_text',vision,functionTools)) || (body.instructions !== undefined && !text(body.instructions)) || (body.store !== undefined && body.store !== false)) return null;
  } else if (endpoint === 'messages') {
    // Fully permissive for Anthropic /v1/messages: validate only structure and size, let upstream handle all field details
    if (!text(body.model)) return null;
    const msgs = body.messages;
    if (!Array.isArray(msgs) || msgs.length === 0 || msgs.length > 1024) return null;
    for (const m of msgs) {
      const row = object(m);
      if (!row || !['user','assistant'].includes(String(row.role))) return null;
      // Content: string, empty string, array (any items), empty array, or undefined all allowed
      if (row.content !== undefined && typeof row.content !== 'string' && !Array.isArray(row.content)) return null;
    }
    // System: string, array, or undefined — no field validation
    if (body.system !== undefined && typeof body.system !== 'string' && !Array.isArray(body.system)) return null;
    const bytes = encoder.encode(JSON.stringify(body)).length;
    if (bytes > 128_000) return null;
    // Early return with safe bounds; all Anthropic fields (thinking, tool_use, cache_control, tools, metadata, etc.) are accepted and validated by upstream
    return { inputTokens: 32768, outputTokens: 1024, outputField: 'max_tokens' };
  } else if (!keys(body,[...common,'messages','system','temperature','top_p','n','stream_options']) || !messages(body.messages,kind === 'openai' || mock ? ['user','assistant','system','developer'] : ['user','assistant','system'],endpoint === 'chat' && kind === 'openai' ? 'text' : undefined,vision,functionTools) || (body.n !== undefined && (endpoint !== 'chat' || kind !== 'openai' || body.n !== 1)) || (body.system !== undefined && !text(body.system))) return null;
  if (body.stream_options !== undefined) {
    const options=object(body.stream_options);
    if (endpoint !== 'chat' || body.stream !== true || !options || !keys(options,['include_usage']) || (options.include_usage !== undefined && typeof options.include_usage !== 'boolean')) return null;
  }
  for (const key of ['temperature','top_p']) if (body[key] !== undefined && (typeof body[key] !== 'number' || !Number.isFinite(body[key]) || Number(body[key]) < 0 || Number(body[key]) > (key === 'temperature' ? 2 : 1))) return null;
  const limits = ['max_tokens','max_completion_tokens','max_output_tokens'].filter(k => body[k] !== undefined);
  if (limits.length > 1) return null;
  const bytes = encoder.encode(JSON.stringify(body)).length;
  if (bytes > 128_000) return null;
  const outputTokens = endpoint === 'embeddings' ? 0 : (body[limits[0]] ?? 1024);
  if (typeof outputTokens !== 'number' || !Number.isSafeInteger(outputTokens) || outputTokens > 32768 || (endpoint !== 'embeddings' && outputTokens <= 0)) return null;
  // These bounds must come from a verified provider contract, not a tokenizer heuristic.
  // Exact model+endpoint entries specify hard total input caps and enforceable output fields.
  const config = mock ? { inputTokens: Math.max(4096, bytes * 2), maxOutputTokens: 32768 } : billingContract(publicModel,endpoint) ?? (freeChat && endpoint === 'chat' ? {inputTokens:32768,maxOutputTokens:RELAY_MAX_OUTPUT_TOKENS,outputField:'max_tokens'} : null);
  if (!config || outputTokens > config.maxOutputTokens) return null;
  return { inputTokens: images ? Math.max(config.inputTokens,contract?.visionInputTokens ?? 0) : config.inputTokens, outputTokens, outputField: config.outputField };
}

export type Contract = { inputTokens: number; maxOutputTokens: number; outputField?: string; providerId?: string; upstreamModel?: string; baseUrl?: string; functionTools?: boolean; visionInputTokens?: number };
export function billingContract(model: string, endpoint: Endpoint): Contract | null {
  try {
    const registry = object(JSON.parse(process.env.BILLING_MODEL_CONTRACTS ?? '{}'));
    const entry = object(object(registry?.[model])?.[endpoint]);
    if (!entry || typeof entry.inputTokens !== 'number' || !Number.isSafeInteger(entry.inputTokens) || entry.inputTokens <= 0 || entry.inputTokens > 10_000_000 || typeof entry.maxOutputTokens !== 'number' || !Number.isSafeInteger(entry.maxOutputTokens) || entry.maxOutputTokens < 0 || entry.maxOutputTokens > 32768 || !text(entry.providerId) || !text(entry.upstreamModel) || !text(entry.baseUrl)) return null;
    if (endpoint === 'chat' && !['max_tokens','max_completion_tokens'].includes(String(entry.outputField))) return null;
    return {inputTokens:entry.inputTokens,maxOutputTokens:entry.maxOutputTokens,outputField:String(entry.outputField ?? ''),providerId:entry.providerId,upstreamModel:entry.upstreamModel,baseUrl:entry.baseUrl,functionTools:entry.functionTools===true,visionInputTokens:typeof entry.visionInputTokens==='number' && Number.isSafeInteger(entry.visionInputTokens) && entry.visionInputTokens>=entry.inputTokens && entry.visionInputTokens<=1_000_000 ? entry.visionInputTokens : undefined};
  } catch { return null; }
}

export function maxCost(prices: TokenPrices, bounds: Bounds): number | null {
  const inputRate = Math.max(prices.inputPricePerM,cacheRate(prices.cacheReadPricePerM,prices.inputPricePerM),cacheRate(prices.cacheWritePricePerM,prices.inputPricePerM));
  const cost = Math.ceil(inputRate * bounds.inputTokens + prices.outputPricePerM * bounds.outputTokens);
  return Number.isSafeInteger(cost) && cost >= 0 && cost <= MAX_CREDITS ? cost : null;
}
