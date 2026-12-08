import { createHmac } from "node:crypto";
import { RELAY_MAX_INPUT_BYTES, RELAY_MAX_OUTPUT_TOKENS, relayInputSize } from "@/lib/relay-limits";
import type { ApiKey, Model, Provider, User } from "@prisma/client";
import {
  EMPTY_USAGE,
  estimateTokens,
  usageFromPayload,
  type Usage,
} from "@/lib/billing";
import { prisma, keepAlive } from "@/lib/db";
import { assertModelAllowed, authenticateApiKey, keyFromRequest } from "@/lib/keys";
import { hitRateLimit, perMinuteLimit } from "@/lib/rate-limit";
import { takeProviderKey } from "@/lib/provider-keys";
import { isSealed, redactSecrets, sealSecret, stripCustomerOverrides } from "@/lib/secrets";
import { closeFailedFreeHold, completeBillingHold, flagBillingHold, HoldDeclined, releaseUnsentBillingHold, reserveBillingHold } from "@/lib/billing-holds";
import { boundedRequest, billingContract, maxCost } from "./bounded-request";
import { responseToChat, chatToResponse } from './responses-bridge';
import { meteredInput } from './vision';
import { usageTracker } from "./provider-accounting";
import { reportFailure } from "./service-errors";
import { upstreamIsMock } from "@/lib/env";
import { SafeUpstreamError, assertUpstreamBaseUrl, upstreamRequestUrl } from "@/lib/upstream-url";

export type Endpoint = "chat" | "responses" | "embeddings" | "messages" | "models";

type CatalogModel = Model & {
  provider: Provider;
};

type ProxyInput = {
  request: Request;
  endpoint: Endpoint;
  preauth?: { user: User; apiKey: ApiKey };
  parsedBody?: unknown;
  skipRateLimit?: boolean;
};

const encoder = new TextEncoder();

export async function handleProxy(input: ProxyInput): Promise<Response> {
  try { return await serveProxy(input); }
  catch (error) {
    const reference = reportFailure(`gateway:${input.endpoint}`,error);
    return fail(input.endpoint,503,`The API is temporarily unavailable. Reference: ${reference}`,"service_unavailable");
  }
}

async function serveProxy({ request, endpoint, preauth, parsedBody, skipRateLimit }: ProxyInput): Promise<Response> {
  if (request.method === "OPTIONS") return cors(new Response(null, { status: 204 }));
  const started = Date.now();
  const auth = preauth ? { ok: true as const, user: preauth.user, apiKey: preauth.apiKey } : await authenticateApiKey(keyFromRequest(request), {checkSpendLimit:false});
  const t1 = Date.now();
  if (endpoint === "messages") console.log(`[PERF:messages] authenticateApiKey: +${t1 - started}ms`);
  if (!auth.ok) return fail(endpoint, auth.status, auth.message, auth.type);

  if (!skipRateLimit && await hitRateLimit(`key:${auth.apiKey.id}`, perMinuteLimit(), 60_000)) {
    await record({
      user: auth.user,
      apiKey: auth.apiKey,
      model: "unknown",
      endpoint,
      status: 429,
      started,
      error: "Rate limit exceeded",
    });
    return fail(endpoint, 429, "Rate limit exceeded for this key. Try again in a minute.", "rate_limit");
  }

  if (endpoint === "models") {
    try {
      const models = await Promise.race([
        prisma.model.findMany({ where: { enabled: true }, orderBy: { publicName: "asc" }, select:{publicName:true,createdAt:true,task:true,freeForCustomers:true,upstreamName:true,provider:{select:{id:true,kind:true,baseUrl:true,enabled:true}}} }),
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 5000))
      ]) as any;
      await record({ user: auth.user, apiKey: auth.apiKey, model: "models", endpoint, status: 200, started });
      return cors(
        Response.json({
          object: "list",
          data: models.filter((model: any)=>model.provider.enabled && assertModelAllowed(auth.apiKey.allowedModels,model.publicName)).map((model: any) => {
            const capabilities = Object.fromEntries((['chat','responses'] as const).map(ep=>{
              const contract=billingContract(model.publicName,ep);
              const matched=model.task==='chat' && routeServes(model.provider.kind,ep) && !!contract && contract.providerId===model.provider.id && contract.baseUrl===model.provider.baseUrl && contract.upstreamModel===model.upstreamName;
              return [ep,{function_tools:matched && model.provider.kind==='openai' && contract.functionTools===true, inline_png:matched && model.provider.kind==='openai' && contract.visionInputTokens!==undefined}];
            }));
            return {id:model.publicName,object:'model',created:Math.floor(model.createdAt.getTime()/1000),owned_by:'cheap-api',apiproton_capabilities:capabilities};
          }),
        }),
      );
    } catch (err) {
      await record({ user: auth.user, apiKey: auth.apiKey, model: "models", endpoint, status: 504, started, error: "Database query timeout" });
      return fail(endpoint, 504, "Models endpoint is temporarily slow. Try again in a moment.", "service_unavailable");
    }
  }

  const mock = upstreamIsMock();
  if ((mock ? process.env.BILLING_TRAFFIC === "paused" : process.env.BILLING_TRAFFIC !== "enabled")) {
    return fail(endpoint, 503, "Paid requests are temporarily paused.", "billing_paused");
  }

  const body = parsedBody ?? (await readBody(request, endpoint));
  if (body instanceof Response) return cors(body);
  const recordBody = asRecord(body);
  const modelName = typeof recordBody.model === "string" ? recordBody.model : "";
  if (!modelName) return fail(endpoint, 400, "Request body needs a model.", "invalid_request");

  const model = await prisma.model.findUnique({
    where: { publicName: modelName },
    include: { provider:true },
  });
  const t2 = Date.now();
  if (!model || !model.enabled) {
    await record({ user: auth.user, apiKey: auth.apiKey, model: modelName, endpoint, status: 404, started, error: "Unknown model" });
    return fail(endpoint, 404, `Unknown model "${modelName}".`, "model_not_found");
  }
  if (!assertModelAllowed(auth.apiKey.allowedModels, model.publicName)) {
    await record({ user: auth.user, apiKey: auth.apiKey, model: model.publicName, endpoint, status: 403, started, error: "Model not allowed" });
    return fail(endpoint, 403, "This key is not allowed to call that model.", "model_not_allowed");
  }
  if (endpoint === "embeddings" && model.task !== "embedding") {
    return fail(endpoint, 400, "This model does not support embeddings.", "invalid_request");
  }
  if (endpoint !== "embeddings" && model.task === "embedding") {
    return fail(endpoint, 400, "Send embedding models to /v1/embeddings.", "invalid_request");
  }
  if (endpoint === "messages" && model.provider.kind !== "anthropic" && !upstreamIsMock()) {
    return fail(endpoint, 400, "This model uses the OpenAI-compatible /v1/chat/completions endpoint.", "invalid_request");
  }
  if (!model.freeForCustomers && auth.apiKey.spendLimitCredits != null && auth.apiKey.spentCredits >= auth.apiKey.spendLimitCredits) {
    return fail(endpoint,403,'Spend limit reached for this key','spend_limit');
  }
  if (!model.freeForCustomers && auth.user.balanceCredits <= 0) {
    await record({ user: auth.user, apiKey: auth.apiKey, model: model.publicName, endpoint, status: 402, started, error: "Insufficient balance" });
    return fail(endpoint, 402, "Insufficient balance. Top up to keep calling the API.", "insufficient_quota");
  }

  if (endpoint === 'responses' && !mock && !billingContract(model.publicName,'responses') && billingContract(model.publicName,'chat')) {
    const chatBody=responseToChat(recordBody);
    if (!chatBody) return fail(endpoint,400,'This model supports text-only Responses requests without tools or stored conversations.','invalid_request');
    // Same model, provider, credential, and reservation; only the wire format changes.
    const reply=await serveProxy({request,endpoint:'chat',preauth:{user:auth.user,apiKey:auth.apiKey},parsedBody:chatBody,skipRateLimit:true});
    return chatToResponse(reply,model.publicName,recordBody.stream===true);
  }
  const stream = Boolean(recordBody.stream) && endpoint !== "embeddings";
  const upstreamSecrets: string[] = [];
  const prices = model.freeForCustomers ? {inputPricePerM:0,outputPricePerM:0,cacheReadPricePerM:0,cacheWritePricePerM:0} : {
    inputPricePerM: model.inputPricePerM,
    outputPricePerM: model.outputPricePerM,
    cacheReadPricePerM: model.cacheReadPricePerM,
    cacheWritePricePerM: model.cacheWritePricePerM,
  };

  const contract = mock ? null : billingContract(model.publicName,endpoint);
  const primary = {provider:model.provider,upstreamName:model.upstreamName};
  const freeChat = model.freeForCustomers && endpoint === 'chat';
  // Only the model's primary mapping is eligible. Billing cannot select an alternate route.
  const route = primary.provider.enabled && routeServes(primary.provider.kind,endpoint) && (mock || (contract ? primary.provider.id === contract.providerId && primary.provider.baseUrl === contract.baseUrl && primary.upstreamName === contract.upstreamModel : freeChat)) ? primary : undefined;
  const cleaned = stripCustomerOverrides(recordBody);
  if (endpoint === 'chat' || endpoint === 'responses') {
    const content = {input:meteredInput(endpoint === 'chat' ? cleaned.messages : cleaned.input).content,instructions:cleaned.instructions,tools:cleaned.tools,tool_choice:cleaned.tool_choice};
    if (content && relayInputSize(content) > RELAY_MAX_INPUT_BYTES) return fail(endpoint,413,'Chat input is too long. Shorten the message or start a new chat.','request_too_large');
    for (const field of ['max_tokens','max_completion_tokens','max_output_tokens']) {
      if (typeof cleaned[field] === 'number' && cleaned[field] > RELAY_MAX_OUTPUT_TOKENS) return fail(endpoint,400,'This model has a 1,024-token output limit.','output_limit');
    }
  }
  const bounds = boundedRequest(cleaned,endpoint,route?.provider.kind ?? "openai",model.publicName,mock,freeChat);
  if (!mock && !route) return fail(endpoint,400,'This model is not configured for this API endpoint. Try Chat Completions or select a supported model.','unsupported_billing_contract');
  if (!bounds) return fail(endpoint,400,'Unsupported request options. Use text input and one output limit. Tools and inline images require support on the selected model and endpoint.','invalid_request');
  const reservedCredits = maxCost(prices,bounds);
  if (reservedCredits === null || (!model.freeForCustomers && reservedCredits === 0)) return fail(endpoint, 503, "This paid model has no billable price configured for this request.", "billing_unavailable");
  let hold: string;
  try {
    hold = await reserveBillingHold({userId:auth.user.id,apiKeyId:auth.apiKey.id,model:model.publicName,endpoint,reservedCredits,prices,freeForCustomers:model.freeForCustomers,modelId:model.id,bounds:{inputTokens:bounds.inputTokens,outputTokens:bounds.outputTokens,provider:route?.provider.id,upstreamModel:route?.upstreamName,stream}});
    const t3 = Date.now();
  } catch (error) {
    if (error instanceof HoldDeclined) return fail(endpoint,402,error.message,"insufficient_quota");
    console.error("billing_reserve_failed");
    return fail(endpoint,503,"Unable to reserve funds. No upstream call was made.","billing_unavailable");
  }
  const finish: Finish = async (usage,status,ttftMs,reason,completedReply) => {
    try { return await completeBillingHold(hold,{usage,status,ttftMs,latencyMs:Date.now()-started,reason,signal:request.signal,completedReply}); }
    catch {
      console.error("billing_settlement_failed",hold);
      await flagBillingHold(hold,"accounting_error").catch(() => undefined);
      return false;
    }
  };
  let dispatched = false;
  try {
    if (request.signal.aborted) {
      await finish(null,499,null,"client_disconnected");
      return fail(endpoint,409,"The request was interrupted.","billing_reconciliation");
    }
    if (mock) return await respondMock({body:cleaned,model:model.publicName,endpoint,stream,started,finish});
    if (!route) throw new Error("missing verified route");
    const response = await forwardOne({requestBody:cleaned,model,endpoint,stream,started,finish,secrets:upstreamSecrets,...route,bounds,userId:auth.user.id,signal:request.signal,dispatch:() => { dispatched = true; }});
    return response;
  } catch (error) {
    const freeClosed = model.freeForCustomers && await closeFailedFreeHold(hold,502,'provider request failed; no charge').catch(() => false);
    const rejectedBeforeAnswer = error instanceof RelayUnavailable;
    const released = freeClosed || ((rejectedBeforeAnswer || (!dispatched && !request.signal.aborted)) && await releaseUnsentBillingHold(hold, rejectedBeforeAnswer ? 'Relay reported model unavailable before answering; reservation returned' : undefined).catch(() => false));
    if (!released) await finish(null,502,null,request.signal.aborted ? "client_disconnected" : "uncertain_upstream_outcome");
    const message = redactSecrets(error instanceof SafeUpstreamError ? error.message : "The upstream outcome could not be confirmed.", upstreamSecrets);
    return released ? fail(endpoint,502,message,"upstream_error") : fail(endpoint,502,`${message} The reservation is pending reconciliation.`,"billing_reconciliation");
  }
}

class RelayUnavailable extends SafeUpstreamError {}

async function relayUnavailableCode(response: Response) {
  if (!response.body) return null;
  const reader=response.body.getReader();
  const decoder=new TextDecoder();
  let raw='';
  try {
    while(raw.length<8192){const chunk=await reader.read();if(chunk.done)break;raw+=decoder.decode(chunk.value,{stream:true});}
    if(raw.length>=8192)return null;
    const code=JSON.parse(raw+decoder.decode())?.error?.code;
    return ['model_unavailable','model_not_found','upstream_unavailable','server_overloaded'].includes(code)?code:null;
  } catch {return null;}
  finally {void reader.cancel().catch(()=>undefined);}
}

type Finish = (usage: Usage | null, status: number, ttftMs: number | null, reason?: string, completedReply?: boolean) => Promise<boolean>;

function routeServes(kind: string, endpoint: Endpoint) {
  if (endpoint === "messages") return kind === "anthropic";
  if (endpoint === "embeddings" || endpoint === "responses") return kind === "openai";
  return endpoint === "chat" && ["openai","anthropic","gemini"].includes(kind);
}

async function forwardOne(input: {
  requestBody: Record<string, unknown>;
  model: CatalogModel;
  provider: Provider;
  upstreamName: string;
  endpoint: Endpoint;
  stream: boolean;
  started: number;
  finish: Finish;
  secrets: string[];
  bounds: { outputTokens: number; outputField?: string };
  signal: AbortSignal;
  userId: string;
  dispatch: () => void;
}): Promise<Response> {
  const provider = input.provider;
  const apiKey = await takeProviderKey(provider);
  if (!provider.enabled || !apiKey) {
    throw new SafeUpstreamError("This model has no upstream key configured.");
  }
  if (apiKey.length >= 8) input.secrets.push(apiKey);
  if (provider.apiKey && !isSealed(provider.apiKey)) {
    await prisma.provider.update({ where: { id: provider.id }, data: { apiKey: sealSecret(provider.apiKey) } }).catch(() => undefined);
  }
  const customerBody = { ...input.requestBody };
  for (const field of ["max_tokens","max_completion_tokens","max_output_tokens"]) delete customerBody[field];
  const kind = provider.kind;
  if (input.endpoint !== "embeddings") {
    const field = input.endpoint === "responses" ? "max_output_tokens" : kind === "openai" ? input.bounds.outputField || "max_tokens" : "max_tokens";
    customerBody[field] = input.bounds.outputTokens;
  }
  if (input.endpoint === "responses") customerBody.store = false;
  const translate = (kind === "anthropic" || kind === "gemini") && input.endpoint === "chat";
  const payload: Record<string,unknown> = kind === "anthropic" && translate ? openaiChatToAnthropic(customerBody,input.upstreamName)
    : kind === "gemini" && translate ? openaiChatToGemini(customerBody)
    : {...customerBody,model:input.upstreamName,stream:input.stream || undefined};
  if (input.stream && kind === "openai" && input.endpoint === "chat") payload.stream_options = { include_usage:true };
  const beforeDns = Date.now();
  const base = await assertUpstreamBaseUrl(provider.baseUrl);
  const beforeFetch = Date.now();
  const hcnFree = input.model.freeForCustomers && base.origin === 'https://api.hcnsec.cn' && kind === 'openai' && input.endpoint === 'chat';
  if (hcnFree) {
    delete payload.stream_options;
    delete payload.temperature;
    delete payload.top_p;
  }
  const suffix =
    kind === "anthropic"
      ? "/v1/messages"
      : kind === "gemini"
        ? `/models/${encodeURIComponent(input.upstreamName)}:${input.stream ? "streamGenerateContent" : "generateContent"}`
        : input.endpoint === "responses"
          ? "/responses"
          : input.endpoint === "embeddings"
            ? "/embeddings"
            : "/chat/completions";
  // Match the admin model-list probe: an OpenAI host root implies /v1.
  const prefix = kind === 'openai' && /^\/*$/.test(base.pathname) ? '/v1' : '';
  const url = upstreamRequestUrl(base, prefix + suffix);
  if (kind === "gemini" && input.stream) url.searchParams.set("alt", "sse");
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const relay = base.origin === 'https://codex-relay.codes';
  if (relay) {
    const salt = process.env.RELAY_END_USER_SECRET || process.env.SESSION_SECRET;
    if (!salt) throw new SafeUpstreamError('Relay user identification is unavailable.');
    headers['X-End-User-Id'] = createHmac('sha256',salt).update(`cheap-api:relay:${input.userId}`).digest('hex').slice(0,32);
  }
  if (kind === "anthropic") {
    headers["x-api-key"] = apiKey;
    headers["anthropic-version"] = "2023-06-01";
  } else if (kind === "gemini") {
    headers["x-goog-api-key"] = apiKey;
  } else {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  const present = (text: string) => {
    const host = base.hostname;
    let out = redactSecrets(text, [...input.secrets, provider.baseUrl, host, provider.name, provider.slug]);
    if (input.upstreamName.length >= 4 && input.upstreamName !== input.model.publicName) {
      out = out.split(input.upstreamName).join(input.model.publicName);
    }
    return out;
  };
  let upstream: Response;
  try {
    // Bound connection/header wait without aborting an active, long-running stream.
    const connection = new AbortController();
    const timeout = setTimeout(() => connection.abort(), relay || hcnFree ? 105_000 : 90_000);
    try {
      const body = JSON.stringify(payload);
      const signal = AbortSignal.any([connection.signal,input.signal,AbortSignal.timeout(10 * 60_000)]);
      signal.throwIfAborted();
      input.dispatch();
      upstream = await fetch(url, { method: "POST", headers, body, redirect: "manual", signal });
    } finally {
      clearTimeout(timeout);
    }
    console.log(JSON.stringify({ event: "proxy_timing", stage: "upstream_headers", preparationMs: beforeDns - input.started, dnsMs: beforeFetch - beforeDns, upstreamMs: Date.now() - beforeFetch, stream: input.stream }));
  } catch {
    throw new SafeUpstreamError('Could not connect to the model provider before the timeout.');
  }
  if (upstream.status >= 300 && upstream.status < 400) {
    await upstream.body?.cancel().catch(() => undefined);
    throw new Error("upstream redirect");
  }
  if (!upstream.ok) {
    if (relay && upstream.status===503) {
      const code=await relayUnavailableCode(upstream);
      if(code) throw new RelayUnavailable(`Relay reports that this model is temporarily unavailable (HTTP 503: ${code}). No charge.`);
      throw new SafeUpstreamError('The upstream provider reports that this model is temporarily unavailable (HTTP 503).');
    }
    if (hcnFree && upstream.body && [400,422].includes(upstream.status)) {
      const reader = upstream.body.getReader();
      try {
        const {value} = await reader.read();
        const text = new TextDecoder().decode(value?.slice(0,4096));
        const hint = /model.{0,60}(not found|not supported|not available|does not exist)|no available channel|not support.{0,20}model|模型.{0,20}(不存在|不可用|不支持)|无可用渠道/i.test(text) ? 'model unavailable' : /max_tokens|max_completion_tokens/i.test(text) ? 'output limit rejected' : /stream_options|streaming|stream/i.test(text) ? 'streaming rejected' : /quota|balance|余额|额度/i.test(text) ? 'provider quota' : /messages|role|content/i.test(text) ? 'message format rejected' : 'request rejected';
        throw new SafeUpstreamError(`The provider rejected this free model request (HTTP ${upstream.status}: ${hint}).`);
      } finally { void reader.cancel().catch(() => undefined); }
    }
    await upstream.body?.cancel().catch(() => undefined);
    throw new SafeUpstreamError(upstream.status === 401 || upstream.status === 403 ? `The provider rejected access (HTTP ${upstream.status}). Check the provider key and model permissions.` : upstream.status === 429 ? 'The provider is rate-limiting requests (HTTP 429). Try again shortly.' : upstream.status === 503 ? 'The upstream provider reports that this model is temporarily unavailable (HTTP 503).' : `The provider did not accept the request (HTTP ${upstream.status}).`);
  }
  const tracker = usageTracker(kind,input.endpoint);
  if (upstream.headers.get('content-type')?.toLowerCase().includes('text/html')) {
    await upstream.body?.cancel().catch(() => undefined);
    throw new SafeUpstreamError('The provider returned a webpage instead of an API response. Check the provider base URL.');
  }
  if (!input.stream) {
    const json = await upstream.json() as Record<string,unknown>;
    const publicJson = kind === "anthropic" && translate ? anthropicToOpenai(json,input.model.publicName)
      : kind === "gemini" ? geminiToOpenai(json,input.model.publicName) : {...json,model:input.model.publicName};
    tracker.event(json,false);
    if (!await input.finish(tracker.result(false),200,Date.now()-input.started,input.signal.aborted ? "client_disconnected" : undefined, kind === 'openai' && input.endpoint === 'chat' && Array.isArray(json.choices) && json.choices.some(choice => (typeof choice?.message?.content === 'string' && choice.message.content.length > 0) || (Array.isArray(choice?.message?.tool_calls) && choice.message.tool_calls.length > 0)) && !json.error)) return billingFailure(input.endpoint);
    return cors(new Response(present(JSON.stringify(publicJson)),{headers:{"Content-Type":"application/json"}}));
  }
  if (!upstream.body) throw new Error("upstream stream missing");
  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let ttft: number | null = null;
  let cancelled = false;
  let ending: Promise<boolean> | undefined;
  const terminalFrames: string[] = [];
  let receivedAnswer = false;
  let receivedFinishReason = false;
  const settle = (reason?: string) => ending ??= input.finish(reason ? null : tracker.result(true),reason ? 502 : 200,ttft,reason, kind === 'openai' && input.endpoint === 'chat' && receivedAnswer && (tracker.completed() || (receivedFinishReason && tracker.responseOk())));
  const stop = (reason: string) => { cancelled = true; void reader.cancel().catch(() => undefined); return settle(reason); };
  const onAbort = () => { const work = stop("client_disconnected"); keepAlive(work); };
  input.signal.addEventListener("abort",onAbort,{once:true});
  if (input.signal.aborted) onAbort();
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        while (!cancelled) {
          const next = await reader.read();
          if (cancelled) break;
          if (next.done) {
            pending += decoder.decode();
            if (pending.trim()) {
              const lastData = pending.split(/\r?\n/).map(sseData).filter(d => d !== null).join('\n');
              if (lastData === '[DONE]' && kind === 'openai' && input.endpoint === 'chat') {
                tracker.done(); terminalFrames.push('data: [DONE]\n\n');
              } else tracker.invalid();
            }
            if (await settle()) {
              if (!cancelled) {
                for (const frame of terminalFrames) controller.enqueue(encoder.encode(frame));
                if (translate || (kind === 'openai' && input.endpoint === 'chat' && receivedFinishReason && !terminalFrames.length)) controller.enqueue(encoder.encode("data: [DONE]\n\n"));
              }
            } else if (!cancelled) controller.enqueue(encoder.encode('event: error\ndata: {"error":{"type":"billing_reconciliation","message":"Usage could not be verified. The reservation is pending reconciliation."}}\n\n'));
            break;
          }
          ttft ??= Date.now()-input.started;
          pending += decoder.decode(next.value,{stream:true});
          if (pending.length > 2_000_000) throw new Error("SSE frame limit");
          const frames = pending.split(/\r?\n\r?\n/);
          pending = frames.pop() ?? "";
          let emitted = false;
          for (const frame of frames) {
            const data = frame.split(/\r?\n/).map(sseData).filter(d => d !== null).join("\n");
            if (!data) continue;
            const wire = present(frame) + "\n\n";
            if (data === "[DONE]") { tracker.done(); if (!translate) terminalFrames.push(wire); if (terminalFrames.length > 8) throw new Error("Duplicate terminal events"); continue; }
            try {
              const json = JSON.parse(data) as Record<string,unknown>;
              tracker.event(json,true);
              const choices = json.choices;
              if (Array.isArray(choices)) {
                if (choices.some(choice => (typeof choice?.delta?.content === 'string' && choice.delta.content.length > 0) || (Array.isArray(choice?.delta?.tool_calls) && choice.delta.tool_calls.length > 0))) receivedAnswer = true;
                if (choices.some(choice => ['stop','length','tool_calls'].includes(choice?.finish_reason))) receivedFinishReason = true;
              }
              if (translate) {
                const delta = present(kind === "gemini" ? geminiDeltaText(json) : anthropicDeltaText(json));
                if (delta) { controller.enqueue(encoder.encode(openAiChunk(input.model.publicName,delta))); emitted = true; }
              } else if (json.type === "message_stop" || json.type === "response.completed") terminalFrames.push(wire);
              else { controller.enqueue(encoder.encode(wire)); emitted = true; }
            } catch { tracker.invalid(); }
            if (terminalFrames.length > 8) throw new Error("Duplicate terminal events");
          }
          if (emitted) return;
        }
        input.signal.removeEventListener("abort",onAbort);
        controller.close();
      } catch {
        input.signal.removeEventListener("abort",onAbort);
        await settle("interrupted_stream");
        void reader.cancel().catch(() => undefined);
        if (!cancelled) controller.error(new Error("Stream interrupted; billing reconciliation required."));
      }
    },
    async cancel() { input.signal.removeEventListener("abort",onAbort); await stop("client_disconnected"); },
  });
  return cors(new Response(stream,{headers:{"Content-Type":"text/event-stream; charset=utf-8","Cache-Control":"no-cache, no-transform"}}));
}

async function respondMock(input: {
  body: Record<string, unknown>;
  model: string;
  endpoint: Endpoint;
  stream: boolean;
  started: number;
  finish: Finish;
}): Promise<Response> {
  const heard = lastUserText(input.body);
  const excerpt = heard.replace(/\s+/g, " ").slice(0, 180);
  const reply = `Mock reply from ${input.model}. I heard: "${excerpt}". Set UPSTREAM_MODE=live when a provider key is ready.`;
  const rawInput = Math.max(1, estimateTokens(JSON.stringify(input.body.messages ?? input.body.input ?? heard)));
  const cacheRead = rawInput > 16 ? Math.floor(rawInput * 0.2) : 0;
  const cacheWrite = input.endpoint === "messages" && cacheRead > 2 ? Math.floor(cacheRead / 2) : 0;
  const output = input.endpoint === "embeddings" ? 0 : estimateTokens(reply);
  const usage: Usage = {
    inputTokens: Math.max(0, rawInput - cacheRead - cacheWrite),
    outputTokens: output,
    cacheReadTokens: cacheRead,
    cacheWriteTokens: cacheWrite,
  };
  const ttft = Date.now() - input.started + 12;

  if (input.endpoint === "embeddings") {
    const vector = Array.from({ length: 8 }, (_, index) =>
      Number((((heard.charCodeAt(index % heard.length) || 1) % 97) / 100).toFixed(4)),
    );
    const settled = await input.finish(usage, 200, ttft);
    if (!settled) return billingFailure(input.endpoint);
    return cors(
      Response.json({
        object: "list",
        model: input.model,
        data: [{ object: "embedding", index: 0, embedding: vector }],
        usage: { prompt_tokens: usage.inputTokens, total_tokens: usage.inputTokens },
      }),
    );
  }

  if (input.stream) {
    const events =
      input.endpoint === "messages"
        ? [
            `event: message_start\ndata: ${JSON.stringify({ type: "message_start", message: { id: "msg_mock", type: "message", role: "assistant", model: input.model, content: [], usage: anthropicUsage(usage) } })}\n\n`,
            `event: content_block_delta\ndata: ${JSON.stringify({ type: "content_block_delta", delta: { type: "text_delta", text: reply } })}\n\n`,
            `event: message_delta\ndata: ${JSON.stringify({ type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: usage.outputTokens } })}\n\n`,
            `event: message_stop\ndata: ${JSON.stringify({ type: "message_stop" })}\n\n`,
          ]
        : [
            `data: ${JSON.stringify({ id: "chatcmpl_mock", object: "chat.completion.chunk", model: input.model, choices: [{ index: 0, delta: { role: "assistant" }, finish_reason: null }] })}\n\n`,
            `data: ${JSON.stringify({ id: "chatcmpl_mock", object: "chat.completion.chunk", model: input.model, choices: [{ index: 0, delta: { content: reply }, finish_reason: null }] })}\n\n`,
            `data: ${JSON.stringify({ id: "chatcmpl_mock", object: "chat.completion.chunk", model: input.model, choices: [{ index: 0, delta: {}, finish_reason: "stop" }], usage: openAiUsage(usage) })}\n\n`,
            `data: [DONE]\n\n`,
          ];
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const event of events) controller.enqueue(encoder.encode(event));
        controller.close();
      },
    });
    const settled = await input.finish(usage, 200, ttft);
    if (!settled) return billingFailure(input.endpoint);
    return cors(new Response(stream, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform" } }));
  }

  const settled = await input.finish(usage, 200, ttft);
  if (!settled) return billingFailure(input.endpoint);
  if (input.endpoint === "messages") {
    return cors(
      Response.json({
        id: "msg_mock",
        type: "message",
        role: "assistant",
        model: input.model,
        stop_reason: "end_turn",
        content: [{ type: "text", text: reply }],
        usage: anthropicUsage(usage),
      }),
    );
  }
  if (input.endpoint === "responses") {
    return cors(
      Response.json({
        id: "resp_mock",
        object: "response",
        status: "completed",
        model: input.model,
        output: [{ type: "message", role: "assistant", content: [{ type: "output_text", text: reply }] }],
        usage: {
          input_tokens: usage.inputTokens + usage.cacheReadTokens,
          output_tokens: usage.outputTokens,
          input_tokens_details: { cached_tokens: usage.cacheReadTokens },
        },
      }),
    );
  }
  return cors(
    Response.json({
      id: "chatcmpl_mock",
      object: "chat.completion",
      created: Math.floor(Date.now() / 1000),
      model: input.model,
      choices: [{ index: 0, message: { role: "assistant", content: reply }, finish_reason: "stop" }],
      usage: openAiUsage(usage),
    }),
  );
}

function billingFailure(endpoint: Endpoint) {
  return fail(endpoint, 502, "Usage could not be verified. The reservation is pending reconciliation.", "billing_reconciliation");
}

function openAiUsage(usage: Usage) {
  const prompt = usage.inputTokens + usage.cacheReadTokens + usage.cacheWriteTokens;
  return {
    prompt_tokens: prompt,
    completion_tokens: usage.outputTokens,
    total_tokens: prompt + usage.outputTokens,
    prompt_tokens_details: { cached_tokens: usage.cacheReadTokens },
  };
}

function anthropicUsage(usage: Usage) {
  return {
    input_tokens: usage.inputTokens,
    output_tokens: usage.outputTokens,
    cache_read_input_tokens: usage.cacheReadTokens,
    cache_creation_input_tokens: usage.cacheWriteTokens,
  };
}

export function openaiChatToAnthropic(body: Record<string, unknown>, upstreamModel: string) {
  const messages = Array.isArray(body.messages) ? body.messages : [];
  const system: string[] = [];
  const rest: { role: string; content: string }[] = [];
  for (const message of messages) {
    if (!message || typeof message !== "object") continue;
    const role = "role" in message ? String(message.role) : "user";
    const content = contentToText("content" in message ? message.content : "");
    if (role === "system") system.push(content);
    else rest.push({ role: role === "assistant" ? "assistant" : "user", content });
  }
  return {
    model: upstreamModel,
    max_tokens: typeof body.max_tokens === "number" ? body.max_tokens : 1024,
    system: system.join("\n") || undefined,
    messages: rest.length ? rest : [{ role: "user", content: "" }],
    stream: Boolean(body.stream),
  };
}

export function openaiChatToGemini(body: Record<string, unknown>) {
  const messages = Array.isArray(body.messages) ? body.messages : [];
  const system: string[] = [];
  const contents: { role: string; parts: { text: string }[] }[] = [];
  for (const message of messages) {
    if (!message || typeof message !== "object") continue;
    const role = "role" in message ? String(message.role) : "user";
    const content = contentToText("content" in message ? message.content : "");
    if (role === "system") system.push(content);
    else contents.push({ role: role === "assistant" ? "model" : "user", parts: [{ text: content }] });
  }
  return {
    systemInstruction: system.length ? { parts: [{ text: system.join("\n") }] } : undefined,
    contents: contents.length ? contents : [{ role: "user", parts: [{ text: "" }] }],
    generationConfig: { maxOutputTokens: typeof body.max_tokens === "number" ? body.max_tokens : 1024 },
  };
}

function geminiText(body: Record<string, unknown>): string {
  const candidates = Array.isArray(body.candidates) ? body.candidates : [];
  const first = candidates[0] && typeof candidates[0] === "object" ? (candidates[0] as Record<string, unknown>) : {};
  const content = first.content && typeof first.content === "object" ? (first.content as Record<string, unknown>) : {};
  return Array.isArray(content.parts) ? content.parts.map((part) => contentToText(part)).join("") : "";
}

function geminiToOpenai(body: Record<string, unknown>, model: string) {
  return {
    id: "chatcmpl_upstream",
    object: "chat.completion",
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [{ index: 0, message: { role: "assistant", content: geminiText(body) }, finish_reason: "stop" }],
    usage: openAiUsage(usageFromPayload(body) ?? EMPTY_USAGE),
  };
}

function geminiDeltaText(json: Record<string, unknown>): string {
  return geminiText(json);
}

function anthropicToOpenai(body: Record<string, unknown>, model: string) {
  const content = Array.isArray(body.content) ? body.content.map((part) => contentToText(part)).join("") : "";
  return {
    id: typeof body.id === "string" ? body.id : "chatcmpl_upstream",
    object: "chat.completion",
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [{ index: 0, message: { role: "assistant", content }, finish_reason: "stop" }],
    usage: openAiUsage(usageFromPayload(body) ?? EMPTY_USAGE),
  };
}

function anthropicDeltaText(json: Record<string, unknown>): string {
  const delta = json.delta;
  if (!delta || typeof delta !== "object") return "";
  const text = (delta as { text?: unknown }).text;
  return typeof text === "string" ? text : "";
}

function openAiChunk(model: string, text: string) {
  return `data: ${JSON.stringify({ id: "chatcmpl_upstream", object: "chat.completion.chunk", model, choices: [{ index: 0, delta: { content: text }, finish_reason: null }] })}\n\n`;
}

function sseData(line: string): string | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith("data:")) return null;
  return trimmed.slice(5).trim();
}

function lastUserText(body: Record<string, unknown>): string {
  if (typeof body.input === "string") return body.input;
  const messages = Array.isArray(body.messages) ? body.messages : [];
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (!message || typeof message !== "object" || !("content" in message)) continue;
    const text = contentToText(message.content);
    if (text.trim()) return text;
  }
  return "Hello";
}

function contentToText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part && typeof part.text === "string") return part.text;
        return "";
      })
      .join("");
  }
  if (content && typeof content === "object" && "text" in content && typeof content.text === "string") return content.text;
  return "";
}

async function readBody(request: Request, endpoint: Endpoint): Promise<Record<string, unknown> | Response> {
  try {
    const max = 128_000;
    if (Number(request.headers.get('content-length')) > max) return fail(endpoint,413,'Request body exceeds the size limit.','request_too_large');
    if (!request.body) return fail(endpoint,400,'Request body must be JSON.','invalid_request');
    const reader = request.body.getReader();
    const decoder = new TextDecoder('utf-8',{fatal:true});
    let size = 0, text = '';
    try {
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.byteLength;
        if (size > max) return fail(endpoint,413,'Request body exceeds the size limit.','request_too_large');
        text += decoder.decode(chunk.value,{stream:true});
      }
    } finally { void reader.cancel().catch(() => undefined); reader.releaseLock(); }
    const parsed: unknown = JSON.parse(text + decoder.decode());
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return fail(endpoint, 400, "Request body must be a JSON object.", "invalid_request");
    }
    return parsed as Record<string, unknown>;
  } catch {
    return fail(endpoint, 400, "Request body must be JSON.", "invalid_request");
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

async function record(input: {
  user: User;
  apiKey: ApiKey;
  model: string;
  endpoint: Endpoint;
  status: number;
  started: number;
  error?: string;
}) {
  await prisma.requestLog.create({
    data: {
      userId: input.user.id,
      apiKeyId: input.apiKey.id,
      model: input.model,
      endpoint: input.endpoint,
      status: input.status,
      latencyMs: Date.now() - input.started,
      error: input.error,
    },
  });
  await prisma.apiKey.update({ where: { id: input.apiKey.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
}

function fail(endpoint: Endpoint, status: number, message: string, type: string) {
  if (endpoint === "messages") {
    return cors(Response.json({ type: "error", error: { type, message } }, { status }));
  }
  return cors(Response.json({ error: { message, type, code: type } }, { status }));
}

function cors(response: Response) {
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type, x-api-key, anthropic-version");
  headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  return new Response(response.body, { status: response.status, headers });
}
