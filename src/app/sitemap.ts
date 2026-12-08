import type { MetadataRoute } from 'next';
import {PUBLIC_SEO,SITE_ORIGIN} from '@/lib/seo';
export default function sitemap(): MetadataRoute.Sitemap {
  return Object.keys(PUBLIC_SEO).map(path=>({url:new URL(path,SITE_ORIGIN).href}));
}
