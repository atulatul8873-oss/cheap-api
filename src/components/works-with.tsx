import type { CSSProperties } from "react";
import { BrandMark, brandProviders } from "@/components/provider-orbit";

function hostOf(appUrl: string) {
  try {
    return new URL(appUrl).host;
  } catch {
    return appUrl.replace(/^https?:\/\//, "").replace(/\/$/, "") || "your-domain";
  }
}

export function WorksWith({ appUrl }: { appUrl: string }) {
  const host = hostOf(appUrl);
  return (
    <div className="mt-8 flex flex-1 flex-col">
      <p className="text-xs text-muted">Works with</p>
      <ul className="brand-grid" aria-label="OpenAI, Claude, Gemini, Grok, DeepSeek, Meta, Mistral, and Qwen">
        {brandProviders.map((provider) => (
          <li key={provider.name} className="brand-tile" style={{ "--brand": provider.color } as CSSProperties}>
            <BrandMark name={provider.name} marks={provider.marks} idPrefix={`works-${provider.name}`} />
            <span>{provider.name === "Llama" ? "Meta" : provider.name}</span>
          </li>
        ))}
      </ul>
      <div className="url-swap" aria-label={`Base URL changes from api.openai.com to ${host}`}>
        <div className="url-swap-side url-swap-before">
          <span>Before</span>
          <code>api.openai.com/v1</code>
        </div>
        <span className="url-swap-arrow" aria-hidden="true">→</span>
        <div className="url-swap-side url-swap-after">
          <span>After</span>
          <code title={`${appUrl}/v1`}>{host}/v1</code>
        </div>
      </div>
    </div>
  );
}
