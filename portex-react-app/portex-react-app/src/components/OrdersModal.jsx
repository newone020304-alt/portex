import { useState } from 'react';
import Icon from './Icon.jsx';
import Modal from './Modal.jsx';

const ORDER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

const EMPTY_COPY = {
  all: {
    heading: 'No bookings yet',
    detail: 'Your live and past Portex rides and deliveries will appear here once you book.',
  },
  active: {
    heading: 'No active bookings',
    detail: 'You have no ongoing rides or deliveries right now.',
  },
  completed: {
    heading: 'No completed bookings',
    detail: 'Finished rides and deliveries will show up in this tab.',
  },
  cancelled: {
    heading: 'No cancelled bookings',
    detail: 'Cancelled requests appear here if you cancel an active booking.',
  },
};

export default function OrdersModal({ orders, onUpdateOrderStatus, onClose }) {
  const [filter, setFilter] = useState('all');

  const filteredOrders = filter === 'all'
    ? orders
    : orders.filter((order) => order.status === filter);
  const emptyState = EMPTY_COPY[filter];

  return (
    <Modal eyebrow="PORTEX ORDERS" title="Your orders" subtitle="Live and past bookings" onClose={onClose}>
      <div className="order-tabs" role="tablist" aria-label="Filter bookings by status">
        {ORDER_TABS.map((tab) => {
          const count = tab.id === 'all'
            ? orders.length
            : orders.filter((order) => order.status === tab.id).length;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              className={`order-tab ${filter === tab.id ? 'is-active' : ''}`}
              onClick={() => setFilter(tab.id)}
            >
              <span>{tab.label}</span>
              {count > 0 ? <b>{count}</b> : null}
            </button>
          );
        })}
      </div>

      {filteredOrders.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state__icon"><Icon name="box" size={24} /></span>
          <h3>{emptyState.heading}</h3>
          <p>{emptyState.detail}</p>
          <button className="button button--primary" type="button" onClick={onClose}>
            Book now <Icon name="arrow" size={16} />
          </button>
        </div>
      ) : (
        <div className="order-list">
          {filteredOrders.map((order) => (
            <article key={order.id} className="order-item">
              <div className="order-item__top">
                <div>
                  <strong>{order.vehicle}</strong>
                  <span>{order.category}</span>
                </div>
                <span className={`order-status order-status--${order.status}`}>
                  {order.status}
                </span>
              </div>
              <p className="order-item__route">{order.pickup} → {order.drop}</p>
              <div className="order-item__meta">
                <span>{order.pickupWindow}</span>
                {order.status === 'active' ? (
                  <div className="order-item__actions">
                    <button type="button" onClick={() => onUpdateOrderStatus(order.id, 'completed')}>
                      Complete
                    </button>
                    <button type="button" onClick={() => onUpdateOrderStatus(order.id, 'cancelled')}>
                      Cancel
                    </button>
                  </div>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </Modal>
  );
}
