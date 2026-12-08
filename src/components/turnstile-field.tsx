"use client";

import { useEffect, useRef } from "react";

type TurnstileApi = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  remove: (widgetId: string) => void;
  reset: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

export function TurnstileField({
  siteKey,
  onToken,
  resetSignal = 0,
}: {
  siteKey: string;
  onToken: (token: string) => void;
  resetSignal?: number;
}) {
  const slot = useRef<HTMLDivElement>(null);
  const widgetId = useRef("");
  const onTokenRef = useRef(onToken);
  useEffect(() => {
    onTokenRef.current = onToken;
  }, [onToken]);

  useEffect(() => {
    if (!siteKey || !slot.current) return;
    let cancelled = false;
    let timer = 0;
    let script: HTMLScriptElement | null = null;

    const render = () => {
      if (cancelled || !slot.current || !window.turnstile || widgetId.current) return;
      widgetId.current = window.turnstile.render(slot.current, {
        sitekey: siteKey,
        theme: "dark",
        size: "normal",
        appearance: "always",
        callback: (token: string) => onTokenRef.current(token),
        "expired-callback": () => onTokenRef.current(""),
        "error-callback": () => onTokenRef.current(""),
      });
    };

    if (window.turnstile) render();
    else {
      script = document.querySelector<HTMLScriptElement>("script[data-turnstile='1']");
      if (!script) {
        script = document.createElement("script");
        script.src = SCRIPT;
        script.async = true;
        script.dataset.turnstile = "1";
        document.head.appendChild(script);
      }
      script.addEventListener("load", render);
      timer = window.setInterval(() => {
        if (window.turnstile) {
          window.clearInterval(timer);
          render();
        }
      }, 50);
    }

    return () => {
      cancelled = true;
      if (timer) window.clearInterval(timer);
      script?.removeEventListener("load", render);
      if (widgetId.current) {
        window.turnstile?.remove(widgetId.current);
        widgetId.current = "";
      }
    };
  }, [siteKey]);

  useEffect(() => {
    if (!resetSignal || !widgetId.current || !window.turnstile) return;
    onTokenRef.current("");
    window.turnstile.reset(widgetId.current);
  }, [resetSignal]);

  if (!siteKey) return <p className="text-sm text-danger">Set TURNSTILE_SITE_KEY on the server before this check can load.</p>;
  return <div ref={slot} className="min-h-[65px] w-[300px] max-w-full" />;
}
