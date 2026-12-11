import type { MetadataRoute } from 'next';
import { portexBlogs } from '../customer-ui/data/blogs';
import { getSiteUrl } from '../lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  if (!siteUrl) return [];

  return [
    { url: siteUrl.toString(), changeFrequency: 'weekly', priority: 1 },
    { url: new URL('/guides', siteUrl).toString(), changeFrequency: 'monthly', priority: 0.7 },
    ...portexBlogs.map((post) => ({
      url: new URL(`/guides/${post.id}`, siteUrl).toString(),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
  ];
}
