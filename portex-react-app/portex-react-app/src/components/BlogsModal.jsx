import { useState } from 'react';
import Icon from './Icon.jsx';
import Modal from './Modal.jsx';
import { portexBlogs } from '../data/blogs.js';

const BLOG_FILTERS = ['All', 'Rides', 'Logistics', 'Outstation'];

export default function BlogsModal({ onSelectCategory, onClose }) {
  const [filter, setFilter] = useState('All');
  const [activePostId, setActivePostId] = useState(null);

  const visiblePosts = filter === 'All'
    ? portexBlogs
    : portexBlogs.filter((post) => post.category === filter);

  const activePost = portexBlogs.find((post) => post.id === activePostId) ?? null;

  return (
    <Modal
      eyebrow="PORTEX BLOG"
      title={activePost ? activePost.title : 'Guides & stories'}
      subtitle={activePost ? `${activePost.category} · ${activePost.readTime}` : 'Practical tips for rides, parcels, and freight'}
      onClose={onClose}
    >
      {activePost ? (
        <div className="blog-detail">
          <button
            type="button"
            className="text-action blog-detail__back"
            onClick={() => setActivePostId(null)}
          >
            ← All articles
          </button>
          <div className="blog-detail__body">
            {activePost.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <button
            type="button"
            className="button button--primary button--full"
            onClick={() => onSelectCategory(activePost.serviceId)}
          >
            {activePost.ctaLabel} <Icon name="arrow" size={16} />
          </button>
        </div>
      ) : (
        <>
          <div className="order-tabs" role="tablist" aria-label="Filter blog articles">
            {BLOG_FILTERS.map((category) => (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={filter === category}
                className={`order-tab ${filter === category ? 'is-active' : ''}`}
                onClick={() => setFilter(category)}
              >
                <span>{category}</span>
              </button>
            ))}
          </div>

          <div className="blog-list">
            {visiblePosts.map((post) => (
              <button
                key={post.id}
                type="button"
                className="blog-card"
                onClick={() => setActivePostId(post.id)}
              >
                <div className="blog-card__meta">
                  <span>{post.category}</span>
                  <span>{post.readTime}</span>
                </div>
                <strong>{post.title}</strong>
                <p>{post.excerpt}</p>
                <span className="blog-card__cta">
                  Read article <Icon name="chevronRight" size={14} />
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </Modal>
  );
}
