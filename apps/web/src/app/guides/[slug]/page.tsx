import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { portexBlogs } from '../../../customer-ui/data/blogs';
import { getSiteUrl, serializeJsonLd } from '../../../lib/site';

const siteUrl = getSiteUrl();

export function generateStaticParams() {
  return portexBlogs.map((post) => ({ slug: post.id }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const post = portexBlogs.find((item) => item.id === params.slug);
  if (!post) return { title: 'Guide not found | PORTEX', robots: { index: false, follow: false } };
  const canonical = `/guides/${post.id}`;
  return {
    title: post.title,
    description: post.excerpt,
    alternates: siteUrl ? { canonical } : undefined,
    openGraph: {
      type: 'article',
      title: post.title,
      description: post.excerpt,
      siteName: 'PORTEX',
      locale: 'en_IN',
      url: siteUrl ? new URL(`/guides/${post.id}`, siteUrl).toString() : undefined,
      images: siteUrl ? ['/portex-social-card.svg'] : undefined,
    },
  };
}

export default function FreightGuidePage({ params }: { params: { slug: string } }) {
  const post = portexBlogs.find((item) => item.id === params.slug);
  if (!post) notFound();
  const rootUrl = siteUrl?.toString();
  const articleData = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.excerpt,
    articleSection: post.category,
    inLanguage: 'en-IN',
    url: siteUrl ? new URL(`/guides/${post.id}`, siteUrl).toString() : undefined,
    publisher: { '@type': 'Organization', name: 'Portex', url: rootUrl },
  };
  const breadcrumbData = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: rootUrl },
      { '@type': 'ListItem', position: 2, name: 'Freight guides', item: siteUrl ? new URL('/guides', siteUrl).toString() : undefined },
      { '@type': 'ListItem', position: 3, name: post.title },
    ],
  };
  return <main className="app-shell theme-light guide-detail"><script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd([articleData, breadcrumbData]) }} /><nav aria-label="Breadcrumb"><Link href="/">PORTEX</Link><span> / </span><Link href="/guides">Guides</Link><span> / {post.title}</span></nav><article><p className="eyebrow">{post.category} · {post.readTime}</p><h1>{post.title}</h1><p className="guide-detail__intro">{post.excerpt}</p>{post.body.map((paragraph: string) => <p key={paragraph}>{paragraph}</p>)}<Link className="button button--primary" href="/#booking-form">{post.ctaLabel}<span aria-hidden="true"> →</span></Link></article><Link className="guide-back" href="/guides">All guides</Link></main>;
}
