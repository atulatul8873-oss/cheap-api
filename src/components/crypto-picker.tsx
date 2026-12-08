"use client";

import { ArrowUpRight, ChevronDown, Layers3, Wallet } from 'lucide-react';
import { COINS } from '@/lib/payments/coins';

export function CryptoPicker({coin, currency, onChange, disabled}:{coin:string;currency:string;onChange:(coin:string,currency:string)=>void;disabled:boolean}) {
  const selected = COINS.find(c=>c.name===coin) ?? COINS[0];
  const network = selected.networks.find(([,code])=>code===currency)?.[0];
  return (
    <fieldset disabled={disabled} className="crypto-checkout mt-5 min-w-0 overflow-hidden rounded-3xl border border-border text-foreground">
      <legend className="sr-only">Cryptocurrency payment</legend>
      <div className="crypto-checkout-banner relative isolate overflow-hidden px-5 py-5 sm:px-6">
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <p className="crypto-checkout-kicker text-[10px] font-bold tracking-[.19em] uppercase">Payment method</p>
            <h3 className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">Crypto checkout</h3>
            <p className="mt-1 text-sm text-muted">Pick an asset and a network.</p>
          </div>
          <span className="crypto-checkout-symbol grid size-10 shrink-0 place-items-center rounded-2xl sm:size-12"><Wallet className="size-5" aria-hidden="true" /></span>
        </div>
      </div>
      <div className="grid gap-3 px-4 py-4 sm:grid-cols-2 sm:px-6">
        <label className="min-w-0 space-y-1.5">
          <span className="block text-xs font-semibold text-muted">Pay with</span>
          <div className="crypto-checkout-field relative flex items-center rounded-xl border border-border">
            <span aria-hidden="true" style={{backgroundColor:selected.color}} className="pointer-events-none absolute left-3 grid size-7 place-items-center rounded-full text-sm font-semibold text-white">{selected.icon}</span>
            <select value={selected.name} onChange={event=>{const next=COINS.find(c=>c.name===event.target.value);if(next) onChange(next.name,next.networks[0]?.[1]??'');}} className="crypto-checkout-select h-12 w-full appearance-none rounded-xl pl-12 pr-8 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2">
              {COINS.map(c=><option key={c.name} value={c.name}>{c.name==='Other'?'Other coin':c.name}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted" aria-hidden="true" />
          </div>
        </label>
        {selected.networks.length>0 ? <label className="min-w-0 space-y-1.5">
          <span className="block text-xs font-semibold text-muted">Send on</span>
          <div className="crypto-checkout-field relative flex items-center rounded-xl border border-border">
            <Layers3 className="crypto-checkout-kicker pointer-events-none absolute left-3.5 size-5" aria-hidden="true" />
            <select value={currency} onChange={event=>onChange(selected.name,event.target.value)} className="crypto-checkout-select h-12 w-full appearance-none rounded-xl pl-11 pr-8 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2">
              {selected.networks.map(([name,id])=><option key={id} value={id}>{name}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 size-4 text-muted" aria-hidden="true" />
          </div>
        </label> : <p className="self-center text-sm text-muted">Choose an available coin on the next page.</p>}
      </div>
      <div className="flex items-start justify-between gap-4 border-t border-border px-4 py-3 sm:px-6">
        <div className="min-w-0"><p className="text-xs font-semibold">{network?`${selected.name} on ${network}`:'Coin selected at checkout'}</p><p className="mt-0.5 text-xs leading-relaxed text-muted">Review the exact amount and any fees before sending funds.</p></div>
        <span className="crypto-checkout-kicker flex shrink-0 items-center gap-1 text-[11px] font-semibold">NOWPayments <ArrowUpRight className="size-3" aria-hidden="true" /></span>
      </div>
    </fieldset>
  );
}
