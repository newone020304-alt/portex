import type { MetadataRoute } from 'next';
import { portexBlogs } from '../customer-ui/data/blogs';

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
  if (!siteUrl) return [];

  return [
    { url: siteUrl, changeFrequency: 'weekly', priority: 1 },
    { url: `${siteUrl}/guides`, changeFrequency: 'monthly', priority: 0.7 },
    ...portexBlogs.map((post) => ({
      url: `${siteUrl}/guides/${post.id}`,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
  ];
}
