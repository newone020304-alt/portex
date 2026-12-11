import type { Metadata } from 'next';
import Link from 'next/link';
import { portexBlogs } from '../../customer-ui/data/blogs';
import { getSiteUrl } from '../../lib/site';

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: 'Freight planning guides',
  description: 'Practical guidance for preparing local and intercity freight requests with Portex.',
  alternates: siteUrl ? { canonical: '/guides' } : undefined,
};

export default function GuidesPage() {
  return <main className="app-shell theme-light guides-page"><nav aria-label="Breadcrumb"><Link href="/">PORTEX</Link><span> / Freight guides</span></nav><header><p className="eyebrow">PORTEX FREIGHT GUIDES</p><h1>Plan a local or intercity shipment</h1><p>Practical notes on vehicle capacity, route details, and pickup preparation for goods transport in Delhi NCR.</p></header><div className="guides-grid">{portexBlogs.map((post) => <article className="guide-card" key={post.id}><p className="eyebrow">{post.category} · {post.readTime}</p><h2><Link href={`/guides/${post.id}`}>{post.title}</Link></h2><p>{post.excerpt}</p><Link className="guide-link" href={`/guides/${post.id}`}>Read guide <span aria-hidden="true">→</span></Link></article>)}</div><Link className="guide-back" href="/#booking-form">Start a freight request</Link></main>;
}
