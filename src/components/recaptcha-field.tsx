"use client";
import {useEffect,useRef,useState} from 'react';
type Api={render:(node:HTMLElement,config:Record<string,unknown>)=>number;reset:(id:number)=>void};
const url='https://www.google.com/recaptcha/api.js?render=explicit';
const api=()=> (window as Window & {grecaptcha?:Api}).grecaptcha;
export function RecaptchaField({siteKey,onToken,resetSignal=0}:{siteKey:string;onToken:(token:string)=>void;resetSignal?:number}) {
  const slot=useRef<HTMLDivElement>(null); const id=useRef<number|null>(null); const callback=useRef(onToken); const [error,setError]=useState('');
  useEffect(()=>{callback.current=onToken},[onToken]);
  useEffect(()=>{
    if(!siteKey) return;
    const container=slot.current; if(!container)return;
    const target=document.createElement('div'); container.appendChild(target);
    let script=document.querySelector<HTMLScriptElement>('script[data-apiproton-captcha]');
    if(!script){script=document.createElement('script');script.src=url;script.async=true;script.dataset.apiprotonCaptcha='1';document.head.appendChild(script);}
    let live=true;
    const clear=()=>{if(live)callback.current('');};
    const timer=window.setInterval(()=>{
      const g=api(); if(!live || typeof g?.render!=='function')return;
      window.clearInterval(timer);
      const compact=container.clientWidth<304;
      target.className=compact?'recaptcha-viewport recaptcha-viewport-compact':'recaptcha-viewport';
      try{id.current=g.render(target,{sitekey:siteKey,size:compact?'compact':'normal',theme:document.documentElement.classList.contains('dark')?'dark':'light',callback:(token:string)=>{if(live){setError('');callback.current(token);}},'expired-callback':clear,'error-callback':()=>{clear();if(live)setError('Google reCAPTCHA could not verify. Reload and try again.');}});}
      catch{if(live)setError('Google reCAPTCHA could not load. Reload and try again.');}
    },100);
    const timeout=window.setTimeout(()=>{window.clearInterval(timer);if(live&&id.current===null)setError('Google reCAPTCHA did not load. Check that Google scripts are allowed.');},12000);
    return ()=>{live=false;window.clearInterval(timer);window.clearTimeout(timeout);if(id.current!==null)try{api()?.reset(id.current);}catch{} id.current=null;target.remove();};
  },[siteKey]);
  useEffect(()=>{if(resetSignal&&id.current!==null){callback.current('');api()?.reset(id.current);}},[resetSignal]);
  return <><div ref={slot}/>{(!siteKey || error)&&<p role="alert" className="text-sm text-danger">{error || 'Google reCAPTCHA is temporarily unavailable.'}</p>}</>;
}
