import type { Usage } from "@/lib/billing";

export const object = (v: unknown): Record<string, unknown> | undefined => v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Record<string,unknown> : undefined;
const count = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= 2_147_483_647;
const validOptional = (v: unknown) => v === undefined || count(v);

type Endpoint = 'chat' | 'messages' | 'responses' | 'embeddings' | 'models';
export function usageTracker(kind: string, endpoint: Endpoint) {
  let usage: Usage | null = null;
  let anthInput: Omit<Usage,'outputTokens'> | null = null;
  let bad = false;
  let terminal = false;
  let responseFailed = false;
  function remember(next: Usage) {
    if (usage && (next.inputTokens !== usage.inputTokens || next.cacheReadTokens !== usage.cacheReadTokens || next.cacheWriteTokens !== usage.cacheWriteTokens || next.outputTokens < usage.outputTokens)) bad = true;
    usage = next;
  }
  function event(payload: unknown, streaming: boolean) {
    const r = object(payload);
    if (!r || r.error || r.type === 'error' || ['response.failed','response.incomplete'].includes(String(r.type))) { bad = true; responseFailed = true; return; }
    if (kind === 'anthropic') {
      const raw = streaming && r.type === 'message_start' ? object(r.message)?.usage : r.usage;
      const u = object(raw);
      if (!streaming || r.type === 'message_start') {
        if (!u || !count(u.input_tokens) || !validOptional(u.cache_read_input_tokens) || !validOptional(u.cache_creation_input_tokens)) { bad = true; return; }
        anthInput = {inputTokens:u.input_tokens,cacheReadTokens:Number(u.cache_read_input_tokens ?? 0),cacheWriteTokens:Number(u.cache_creation_input_tokens ?? 0)};
      }
      if (!streaming || r.type === 'message_delta') {
        if (!anthInput || !u || !count(u.output_tokens) || (u.input_tokens !== undefined && u.input_tokens !== anthInput.inputTokens) || (u.cache_read_input_tokens !== undefined && u.cache_read_input_tokens !== anthInput.cacheReadTokens) || (u.cache_creation_input_tokens !== undefined && u.cache_creation_input_tokens !== anthInput.cacheWriteTokens)) { bad = true; return; }
        remember({...anthInput,outputTokens:u.output_tokens});
      }
      if (r.type === 'message_stop') terminal = true;
      return;
    }
    if (kind === 'gemini') {
      const raw = r.usageMetadata;
      const u = object(raw);
      if (Array.isArray(r.candidates) && r.candidates.some(c => typeof object(c)?.finishReason === 'string')) terminal = true;
      if (raw === undefined) return;
      if (!u || !count(u.promptTokenCount) || !validOptional(u.candidatesTokenCount) || !validOptional(u.cachedContentTokenCount) || !validOptional(u.thoughtsTokenCount) || !count(u.totalTokenCount) || (u.toolUsePromptTokenCount !== undefined && u.toolUsePromptTokenCount !== 0)) { bad = true; return; }
      const out = Number(u.candidatesTokenCount ?? 0) + Number(u.thoughtsTokenCount ?? 0);
      const cache = Number(u.cachedContentTokenCount ?? 0);
      if (cache > u.promptTokenCount || out + u.promptTokenCount !== u.totalTokenCount) { bad = true; return; }
      remember({inputTokens:u.promptTokenCount-cache,outputTokens:out,cacheReadTokens:cache,cacheWriteTokens:0});
      return;
    }
    if (endpoint === 'responses' && streaming && r.type !== 'response.completed') return;
    const root = endpoint === 'responses' && streaming ? object(r.response) : r;
    if (endpoint === 'responses' && root?.status !== 'completed') { bad = true; return; }
    if (endpoint === 'responses' && streaming) terminal = true;
    const raw = root?.usage;
    if (raw == null) return;
    const u = object(raw);
    if (!u) { bad = true; return; }
    const prompt = endpoint === 'responses' ? u.input_tokens : u.prompt_tokens;
    const output = endpoint === 'embeddings' ? (u.completion_tokens ?? 0) : endpoint === 'responses' ? u.output_tokens : u.completion_tokens;
    const details = endpoint === 'responses' ? u.input_tokens_details : u.prompt_tokens_details;
    const cached = object(details)?.cached_tokens ?? 0;
    const outputDetails = endpoint === 'responses' ? u.output_tokens_details : u.completion_tokens_details;
    const reasoning = object(outputDetails)?.reasoning_tokens ?? 0;
    if (!count(prompt) || !count(output) || !count(cached) || cached > prompt || !count(reasoning) || reasoning > output || (details != null && !object(details)) || (outputDetails != null && !object(outputDetails)) || !validOptional(u.total_tokens) || (u.total_tokens !== undefined && u.total_tokens !== prompt+output) || (endpoint === 'embeddings' && output !== 0)) { bad = true; return; }
    remember({inputTokens:prompt-cached,outputTokens:output,cacheReadTokens:cached,cacheWriteTokens:0});
  }
  return { event, done: () => { if (kind === 'openai' && endpoint === 'chat') terminal = true; }, invalid: () => { bad = true; responseFailed = true; }, completed: () => terminal && !responseFailed, responseOk: () => !responseFailed, result: (stream: boolean): Usage | null => !bad && (!stream || terminal) && usage && usage.inputTokens+usage.cacheReadTokens+usage.cacheWriteTokens > 0 ? usage : null };
}
