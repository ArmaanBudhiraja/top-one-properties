import type { MetadataRoute } from 'next';
import { fetchProperties } from '@/lib/api/properties';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: 'daily', priority: 1.0 },
    { url: `${baseUrl}/properties`, changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/about`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/contact`, changeFrequency: 'monthly', priority: 0.7 },
  ];

  try {
    const res = await fetchProperties({ limit: 50 });
    const propertyRoutes: MetadataRoute.Sitemap = res.items.map((prop) => ({
      url: `${baseUrl}/properties/${prop.slug}`,
      lastModified: prop.publishedAt || prop.createdAt,
      changeFrequency: 'weekly',
      priority: 0.8,
    }));
    return [...staticRoutes, ...propertyRoutes];
  } catch {
    return staticRoutes;
  }
}
