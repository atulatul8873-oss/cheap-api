import {pageSeo} from '@/lib/seo';
export const metadata = pageSeo('/docs');

export default function DocsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="text-lg font-medium tracking-tight">Quick start</h1>
      <ol className="mt-6 list-decimal space-y-3 pl-5 text-sm leading-6 text-muted">
        <li>Create an account, copy the key shown once, and open the confirmation link in your email before you sign in.</li>
        <li>Base URL for OpenAI-compatible clients: <code className="font-mono text-foreground">https://apiproton.com/v1</code></li>
        <li>Send <code className="font-mono text-foreground">Authorization: Bearer sk-...</code></li>
        <li>Claude Code uses the same host with <code className="font-mono text-foreground">ANTHROPIC_BASE_URL</code> and <code className="font-mono text-foreground">ANTHROPIC_AUTH_TOKEN</code>.</li>
      </ol>
      <h2 className="mt-10 text-xl font-semibold">Endpoints</h2>
      <ul className="mt-3 space-y-2 font-mono text-sm">
        <li>POST /v1/chat/completions</li>
        <li>POST /v1/responses</li>
        <li>POST /v1/embeddings</li>
        <li>POST /v1/messages</li>
        <li>GET /v1/models</li>
      </ul>
      <h2 className="mt-10 text-xl font-semibold">Model capabilities</h2>
      <p className="mt-3 text-sm leading-6 text-muted">Text, function calling, and image input are separate capabilities. Check <code>apiproton_capabilities</code> in <code>GET /v1/models</code> for the selected model and endpoint. Some apps use their own capability test and may not read this field. Enable only features supported by the selected route.</p>
      <h2 className="mt-10 text-xl font-semibold">Billing</h2>
      <p className="mt-3 text-sm leading-6 text-muted">Prices are USD per 1 million tokens, split into input, output, cache read, and cache write. Your balance, top-ups, spend limits, and request costs are dollars. A single request can cost a fraction of a cent, so the request log shows enough decimal places to see it.</p>
      <h2 className="mt-10 text-xl font-semibold">Errors</h2>
      <ul className="mt-3 space-y-2 text-sm text-muted">
        <li>401 — missing, revoked, or expired key</li>
        <li>402 — balance is empty, or the call costs more than you have</li>
        <li>403 — model not allowed, spend limit reached, or account disabled</li>
        <li>429 — the key sent too many requests this minute</li>
      </ul>
      <p className="mt-8 text-sm text-muted">Keep keys on a server you control.</p>
    </main>
  );
}
