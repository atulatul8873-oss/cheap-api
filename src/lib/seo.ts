import type { Metadata } from 'next';

export const SITE_ORIGIN = 'https://apiproton.com';
export const PUBLIC_SEO = {
  '/': ['Apiproton | Prepaid AI API Gateway', 'Use one API key for multiple AI models. Apiproton offers a prepaid USD balance, an OpenAI-compatible API, browser chat, and per-key spending limits.'],
  '/docs': ['AI API Documentation', 'Connect to Apiproton at apiproton.com/v1. Learn how to authenticate with your API key, list models, and send chat requests using OpenAI-compatible clients.'],
  '/pricing': ['AI Model Pricing', 'Compare Apiproton model prices per million input, output, and cached input tokens. See which models are free to customers and which require prepaid credit.'],
  '/contacts': ['Contact and Support', 'Find support and contact information for Apiproton, the prepaid AI API gateway.'],
  '/privacy': ['Privacy Policy', 'Read how Apiproton handles account information, API requests, and payment data.'],
  '/refunds': ['Refund Policy', 'Read Apiproton’s refund policy for prepaid API balances and payments.'],
  '/terms': ['Terms of Service', 'Read the terms for using Apiproton’s prepaid AI API and chat service.'],
} as const;
export const privateMetadata: Metadata = {robots:{index:false,follow:false}};
export function pageSeo(path:keyof typeof PUBLIC_SEO):Metadata {
  const [title,description]=PUBLIC_SEO[path];
  const url=new URL(path,SITE_ORIGIN).href;
  return {title:path==='/'?{absolute:title}:title,description,alternates:{canonical:url},openGraph:{type:'website',siteName:'Apiproton',title,description,url},twitter:{card:'summary',title,description}};
}
