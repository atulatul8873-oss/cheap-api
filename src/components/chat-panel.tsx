"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowUp, Braces, CircleStop, LayoutGrid, Sparkles, Wand2, ArrowUpRight, MessageSquarePlus, Copy, Check, Settings2, ChevronRight } from "lucide-react";
import { HtmlArtifact } from "@/components/html-artifact";
import { lastArtifact, splitArtifacts, type Artifact } from "@/lib/artifacts";
import { cn } from "@/lib/cn";
import { RELAY_MAX_INPUT_BYTES, RELAY_MAX_OUTPUT_TOKENS, relayInputSize } from "@/lib/relay-limits";

type ChatMessage = { role: "user" | "assistant"; content: string; model?: string; reasoning?: string; startedAt?: number; waitMs?: number };

const STARTERS = [
  { icon: Sparkles, prompt: "Build a pricing page for a specialty coffee subscription, with three tiers and a dark, editorial feel." },
  { icon: LayoutGrid, prompt: "Make a kanban board with drag and drop, three columns, and a card composer." },
  { icon: Wand2, prompt: "Design a glassy sign-in card with an animated aurora background and form validation." },
];

export function ChatPanel({ models, freeModels = [] }: { models: string[]; freeModels?: string[] }) {
  const [model, setModel] = useState(models[0] ?? "");
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [active, setActive] = useState<Artifact | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [temperature, setTemperature] = useState<number | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  useEffect(() => {
    const area = inputRef.current;
    if (!area) return;
    area.style.height = "auto";
    area.style.height = `${Math.min(area.scrollHeight, 160)}px`;
  }, [input]);

  function openArtifact(artifact: Artifact) {
    setActive(artifact);
    setPanelOpen(true);
  }

  function reset() {
    abortRef.current?.abort();
    abortRef.current = null;
    setMessages([]);
    setError("");
    setPending(false);
    setActive(null);
    setPanelOpen(false);
    inputRef.current?.focus();
  }

  async function send(text?: string) {
    const content = (text ?? input).trim();
    if (!content || pending || !model) return;
    const history = messages.filter(message => message.content.trim()).slice(-39);
    const next: ChatMessage[] = [...history, { role: "user", content }];
    const outboundMessages = next.map(({role,content}) => ({role,content}));
    if (relayInputSize(outboundMessages) > RELAY_MAX_INPUT_BYTES) {
      setError('This chat is too long for this model. Shorten the message or start a new chat.');
      return;
    }
    const startedAt = performance.now();
    let reasoning = '';
    let waitMs: number | undefined;
    let assembled = '';
    const reply = (): ChatMessage => ({role:'assistant',content:assembled,model,reasoning,startedAt,waitMs});
    setMessages([...next, reply()]);
    setInput("");
    setError("");
    setPending(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch("/api/playground", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model, messages:outboundMessages, stream:true, max_tokens:RELAY_MAX_OUTPUT_TOKENS, ...(temperature === null ? {} : {temperature}) }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const payload = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new Error(payload?.error?.message || "The request failed.");
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let finished = false;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const data = trimmed.slice(5).trim();
          if (!data) continue;
          if (data === "[DONE]") { finished = true; continue; }
          const json = JSON.parse(data) as { choices?: { delta?: { content?: unknown; reasoning_content?: unknown; reasoning?: unknown } }[]; error?: {message?:string} };
          if (json.error) throw new Error(json.error.message || "The request requires billing reconciliation.");
          const delta = json.choices?.[0]?.delta;
          const text = typeof delta?.content === 'string' ? delta.content : '';
          const thought = delta?.reasoning_content ?? delta?.reasoning;
          if (typeof thought === 'string') reasoning += thought.slice(0, Math.max(0, 24000 - reasoning.length));
          if (text && !assembled) waitMs = performance.now() - startedAt;
          assembled += text;
          if ((text || typeof thought === 'string') && abortRef.current === controller) setMessages([...next, reply()]);
        }
      }
      if (!finished) throw new Error("The response ended before billing was confirmed. Check Requests for the hold status.");
      if (abortRef.current !== controller) return;
      waitMs ??= performance.now() - startedAt;
      setMessages([...next, reply()]);
      const artifact = lastArtifact(assembled);
      if (artifact) openArtifact(artifact);
    } catch (caught) {
      if (abortRef.current === controller) {
        const aborted = controller.signal.aborted;
        if (!aborted) setError(caught instanceof Error ? caught.message : "The request failed.");
        waitMs ??= performance.now() - startedAt;
        setMessages(assembled || reasoning ? [...next, reply()] : next);
      }
    } finally {
      if (abortRef.current === controller) {
        setPending(false);
        abortRef.current = null;
        inputRef.current?.focus();
      }
    }
  }

  const canSend = Boolean(model) && input.trim().length > 0 && !pending;

  return (
    <div className="chat-workspace flex min-h-0 min-w-0 flex-1 overflow-hidden">
      <section className="chat-main flex min-w-0 flex-1 flex-col">
        <header className="chat-header flex shrink-0 flex-wrap items-center gap-2 border-b border-border px-4 py-2.5 sm:gap-3">
          <span className="relative flex size-2 shrink-0">
            <span className="absolute inline-flex size-2 rounded-full bg-success/40 motion-safe:animate-ping" />
            <span className="relative inline-flex size-2 rounded-full bg-success" />
          </span>
          <h2 className="text-[13px] font-semibold tracking-tight">Chat workspace</h2>
          <div className="ml-auto flex items-center gap-2">
            <select
              aria-label="Model"
              value={model}
              onChange={(event) => setModel(event.target.value)}
              className="h-8 max-w-52 rounded-lg border border-border bg-background px-2 text-xs text-foreground outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              {models.length === 0 ? <option value="">No chat models</option> : null}
              {freeModels.length > 0 && <optgroup label="Free models">{freeModels.map(name => <option key={name} value={name}>{name} · Free</option>)}</optgroup>}
              {models.some(name => !freeModels.includes(name)) && <optgroup label="Paid models">{models.filter(name => !freeModels.includes(name)).map(name => <option key={name} value={name}>{name}</option>)}</optgroup>}
            </select>
            <details className="relative z-20">
              <summary title="Chat settings" aria-label="Chat settings" className="grid size-8 cursor-pointer list-none place-items-center rounded-lg border border-border text-muted hover:text-foreground [&::-webkit-details-marker]:hidden">
                <Settings2 className="size-4" aria-hidden="true" />
              </summary>
              <div className="absolute right-0 top-10 w-[min(20rem,75vw)] space-y-4 rounded-xl border border-border bg-card p-4 shadow-xl">
                <div className="flex items-center justify-between gap-2 text-sm">
                  <label htmlFor="chat-temperature" className="font-medium">Temperature</label>
                  <button type="button" onClick={() => setTemperature(temperature === null ? 1 : null)} aria-pressed={temperature === null} className="rounded-md border border-border px-2 py-1">{temperature === null ? 'Auto' : 'Reset to Auto'}</button>
                </div>
                {temperature === null ? <p className="text-xs text-muted">Uses the selected model’s default. Click Auto to set it manually.</p> : <div className="flex items-center gap-3 text-sm"><input id="chat-temperature" type="range" min={0} max={2} step={0.1} value={temperature} aria-label="Temperature" onChange={event => setTemperature(Number(event.target.value))} className="min-w-0 flex-1 accent-amber-400" /><output htmlFor="chat-temperature">{temperature.toFixed(1)}</output></div>}
              </div>
            </details>
            <button
              type="button"
              onClick={reset}
              title="New chat"
              aria-label="New chat"
              className="grid size-8 place-items-center rounded-lg border border-border text-muted transition-colors hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
            >
              <MessageSquarePlus className="size-4" />
            </button>
          </div>
        </header>

        <div ref={scrollRef} className="chat-scroll flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-4 lg:px-6">
          {messages.length === 0 ? (
            <div className="chat-welcome mx-auto my-auto flex w-full max-w-3xl shrink-0 flex-col gap-5">
              <div>
                <div className="chat-welcome-icon"><Sparkles size={23} /></div>
                <span className="chat-eyebrow">YOUR CREATIVE SPACE</span>
                <h3 className="chat-welcome-title">What shall we <span>create today?</span></h3>
                <p className="mt-2 max-w-md text-sm leading-6 text-muted">
                  Think out loud, explore an idea, or bring something to life. Your creative copilot is ready when you are.
                </p>
              </div>
              {models.length === 0 ? (
                <p className="rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">
                  No chat models are enabled yet. Add a provider and a model in the admin panel, then reload this page.
                </p>
              ) : (
                <div className="chat-starters grid gap-2">
                  {STARTERS.map((starter) => (
                    <button
                      key={starter.prompt}
                      type="button"
                      onClick={() => void send(starter.prompt)}
                      className="chat-starter group flex items-center gap-3 rounded-xl border border-border bg-background/40 px-4 py-3 text-left transition-colors hover:border-accent/40 hover:bg-accent/[0.05] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
                    >
                      <starter.icon className="size-4 shrink-0 text-muted group-hover:text-accent" />
                      <span className="text-[13px] leading-5 text-foreground/90">{starter.prompt}</span><ArrowUpRight className="chat-starter-arrow size-4 shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="chat-thread mx-auto flex w-full max-w-3xl shrink-0 flex-col gap-6">
              {messages.map((message, index) =>
                message.role === "user" ? (
                  <div key={index} className="flex justify-end">
                    <p className="chat-user-message max-w-[85%] rounded-2xl rounded-br-md border border-border bg-foreground/[0.06] px-4 py-2.5 text-[14px] leading-6 whitespace-pre-wrap break-words">
                      {message.content}
                    </p>
                  </div>
                ) : (
                  <AssistantBubble
                    key={index}
                    content={message.content}
                    model={message.model ?? 'Assistant'}
                    reasoning={message.reasoning}
                    startedAt={message.startedAt}
                    waitMs={message.waitMs}
                    pending={pending && index === messages.length - 1}
                    onOpen={openArtifact}
                    activeCode={panelOpen && active ? active.code : null}
                  />
                ),
              )}
            </div>
          )}
        </div>

        {error ? (
          <div className="mx-3 mb-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">{error}</div>
        ) : null}

        <div className="chat-composer-wrap shrink-0 p-3">
          <form className="chat-composer-form"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <div className="chat-composer flex items-end gap-2 rounded-xl border border-border bg-background px-3 py-2 transition-shadow focus-within:border-accent/50 focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_14%,transparent)]">
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void send();
                  }
                }}
                placeholder={models.length === 0 ? "No model available" : "Describe the page or component you want…"}
                disabled={models.length === 0}
                className="max-h-40 min-h-7 flex-1 resize-none bg-transparent py-1 text-sm leading-6 outline-none placeholder:text-muted disabled:cursor-not-allowed"
              />
              <button
                type={pending ? "button" : "submit"}
                onClick={() => {
                  if (pending) abortRef.current?.abort();
                }}
                disabled={pending ? false : !canSend}
                aria-label={pending ? "Stop generating" : "Send message"}
                className={cn(
                  "chat-send grid size-8 shrink-0 place-items-center rounded-lg transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
                  pending ? "border border-border text-foreground hover:bg-foreground/5" : "bg-accent text-white disabled:opacity-40",
                )}
              >
                {pending ? <CircleStop className="size-4" /> : <ArrowUp className="size-4" />}
              </button>
            </div>
            <div className="mt-1.5 flex items-center justify-between px-1 text-[10.5px] text-muted">
              <span>Enter to send · Shift + Enter for a new line</span>
              <span className="font-mono">{model || "no model"}</span>
            </div>
          </form>
        </div>
      </section>

      {panelOpen && active ? (
        <div className="fixed inset-0 z-40 bg-background lg:static lg:z-auto lg:w-[46%] lg:min-w-[280px] lg:max-w-[720px]">
          <HtmlArtifact artifact={active} onClose={() => setPanelOpen(false)} />
        </div>
      ) : null}
    </div>
  );
}

function AssistantBubble({
  content,
  model,
  reasoning,
  startedAt,
  waitMs,
  pending,
  onOpen,
  activeCode,
}: {
  content: string;
  model: string;
  reasoning?: string;
  startedAt?: number;
  waitMs?: number;
  pending: boolean;
  onOpen: (artifact: Artifact) => void;
  activeCode: string | null;
}) {
  const { segments } = useMemo(() => splitArtifacts(content), [content]);
  const [copied, setCopied] = useState(false);
  async function copyReply() {
    try { await navigator.clipboard.writeText(content); setCopied(true); window.setTimeout(() => setCopied(false), 1600); } catch { /* Clipboard may be unavailable. */ }
  }


  return (
    <div className="chat-assistant flex flex-col gap-3">
      <div className="chat-assistant-label"><span className="chat-assistant-avatar"><Sparkles size={13} /></span><span>{model || "Assistant"}</span><span className="chat-assistant-dot">?</span></div>
      {startedAt !== undefined && <ThinkingStatus startedAt={startedAt} waitMs={waitMs} waiting={pending && waitMs === undefined} reasoning={reasoning} />}
      {segments.map((segment, index) =>
        segment.type === "text" ? (
          <p key={index} className="text-[14.5px] leading-7 whitespace-pre-wrap break-words [text-wrap:pretty]">
            {renderInline(segment.text)}
          </p>
        ) : (
          <ArtifactChip
            key={index}
            artifact={segment.artifact}
            open={activeCode === segment.artifact.code}
            onOpen={() => onOpen(segment.artifact)}
          />
        ),
      )}
      {pending && content ? <span className="inline-block h-4 w-[2px] bg-accent motion-safe:animate-pulse" aria-hidden="true" /> : content ? <button type="button" className="chat-copy" aria-label={copied ? "Copied" : "Copy response"} onClick={() => void copyReply()}>{copied ? <Check size={14} /> : <Copy size={14} />} <span>{copied ? "Copied" : "Copy"}</span></button> : null}
    </div>
  );
}

function ThinkingStatus({startedAt,waitMs,waiting,reasoning}:{startedAt:number;waitMs?:number;waiting:boolean;reasoning?:string}) {
  const [elapsed, setElapsed] = useState(0);
  const [expanded, setExpanded] = useState(true);
  const panelId = useId();
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => setElapsed(performance.now() - startedAt), 200);
    return () => window.clearInterval(timer);
  }, [startedAt, waiting]);
  const seconds = Math.floor(Math.max(0,waitMs ?? elapsed)/1000);
  const duration = seconds < 60 ? `${seconds} s` : `${Math.floor(seconds/60)}m ${seconds%60}s`;
  const label = waiting ? 'Thinking' : reasoning ? 'Thought for' : 'Time to first reply';
  const row = <><span className="grid grid-cols-3 gap-[2px]" aria-hidden="true">{Array.from({length:9},(_,i)=><span key={i} className={cn('size-[3px] rounded-[1px] bg-current',waiting?'motion-safe:animate-pulse':i%3===0?'opacity-40':'')} style={{animationDelay:`${i*75}ms`}} />)}</span><span>{label}</span><span className="tabular-nums">{duration}</span></>;
  const style = 'flex w-fit items-center gap-2 rounded-md px-2 py-1 text-xs text-muted';
  if (!reasoning) return <div className={style}>{row}</div>;
  return <div className="max-w-full rounded-md">
    <button type="button" aria-expanded={expanded} aria-controls={panelId} onClick={() => setExpanded(open => !open)} className={cn(style,'cursor-pointer hover:bg-foreground/5 focus-visible:outline focus-visible:outline-accent')}>
      {row}<ChevronRight className={cn('size-3.5 motion-safe:transition-transform', expanded && 'rotate-90')} aria-hidden="true" />
    </button>
    <p id={panelId} hidden={!expanded} className="ml-2 mt-1 max-h-64 overflow-auto whitespace-pre-wrap break-words border-l border-border pl-3 text-sm leading-6 text-muted">{reasoning}</p>
  </div>;
}

function ArtifactChip({ artifact, open, onOpen }: { artifact: Artifact; open: boolean; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        "chat-artifact group flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
        open ? "border-accent/50 bg-accent/[0.07]" : "border-border bg-background/50 hover:border-accent/40 hover:bg-accent/[0.05]",
      )}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent/15 text-accent">
        <Braces className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium">{artifact.title}</span>
        <span className="block font-mono text-[10px] text-muted">
          HTML · {artifact.code.split("\n").length} lines · sandboxed
        </span>
      </span>
      <span className="shrink-0 text-[11px] text-accent">{open ? "Open" : "Preview"}</span>
    </button>
  );
}

function renderInline(text: string) {
  const parts = text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/g);
  return parts.map((part, index) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={index} className="rounded bg-foreground/[0.08] px-1 py-0.5 font-mono text-[0.85em]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={index} className="font-medium text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={index}>{part}</span>;
  });
}
