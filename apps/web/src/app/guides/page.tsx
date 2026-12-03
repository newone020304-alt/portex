import type { Metadata } from 'next';
import Link from 'next/link';
import { portexBlogs } from '../../customer-ui/data/blogs';

export const metadata: Metadata = {
  title: 'Freight planning guides | PORTEX',
  description: 'Practical guidance for preparing local and intercity freight requests with Portex.',
  alternates: process.env.NEXT_PUBLIC_SITE_URL ? { canonical: '/guides' } : undefined,
};

export default function GuidesPage() {
  return <main className="app-shell theme-light guides-page"><nav aria-label="Breadcrumb"><Link href="/">PORTEX</Link><span> / Guides</span></nav><header><p className="eyebrow">PORTEX GUIDES</p><h1>Plan a freight shipment</h1><p>Address details, vehicle choices, route estimates, and pickup planning for local and intercity loads.</p></header><div className="guides-grid">{portexBlogs.map((post) => <article className="guide-card" key={post.id}><p className="eyebrow">{post.category} · {post.readTime}</p><h2><Link href={`/guides/${post.id}`}>{post.title}</Link></h2><p>{post.excerpt}</p><Link className="guide-link" href={`/guides/${post.id}`}>Read guide <span aria-hidden="true">→</span></Link></article>)}</div><Link className="guide-back" href="/#booking-form">Start a freight request</Link></main>;
}
