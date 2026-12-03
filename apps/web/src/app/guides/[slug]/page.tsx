import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { portexBlogs } from '../../../customer-ui/data/blogs';

export function generateStaticParams() {
  return portexBlogs.map((post) => ({ slug: post.id }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const post = portexBlogs.find((item) => item.id === params.slug);
  if (!post) return { title: 'Guide not found | PORTEX', robots: { index: false, follow: false } };
  const canonical = `/guides/${post.id}`;
  return {
    title: `${post.title} | PORTEX Guides`,
    description: post.excerpt,
    alternates: process.env.NEXT_PUBLIC_SITE_URL ? { canonical } : undefined,
    openGraph: { type: 'article', title: post.title, description: post.excerpt },
  };
}

export default function FreightGuidePage({ params }: { params: { slug: string } }) {
  const post = portexBlogs.find((item) => item.id === params.slug);
  if (!post) notFound();
  return <main className="app-shell theme-light guide-detail"><nav aria-label="Breadcrumb"><Link href="/">PORTEX</Link><span> / </span><Link href="/guides">Guides</Link><span> / {post.title}</span></nav><article><p className="eyebrow">{post.category} · {post.readTime}</p><h1>{post.title}</h1><p className="guide-detail__intro">{post.excerpt}</p>{post.body.map((paragraph: string) => <p key={paragraph}>{paragraph}</p>)}<Link className="button button--primary" href="/#booking-form">{post.ctaLabel}<span aria-hidden="true"> →</span></Link></article><Link className="guide-back" href="/guides">All guides</Link></main>;
}
