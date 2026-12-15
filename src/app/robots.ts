import type { MetadataRoute } from 'next';
import { CANARY_IDS } from '@/lib/canary';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // Never link these from anywhere visible: Disallow entries act as a
        // honeypot for scrapers that crawl "hidden" areas aggressively.
        disallow: ['/app/', '/api/', '/r/', `/c/${CANARY_IDS.robots.key}/`],
      },
    ],
  };
}
