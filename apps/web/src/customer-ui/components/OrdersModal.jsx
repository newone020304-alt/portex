import { useMemo, useState } from 'react';
import Icon from './Icon.jsx';
import Modal from './Modal.jsx';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
];

function orderGroup(status) {
  const normalized = String(status || '').toUpperCase();
  if (normalized === 'CANCELLED') return 'cancelled';
  if (normalized === 'COMPLETED' || normalized === 'DELIVERED') return 'completed';
  return 'active';
}

function statusLabel(status) {
  return String(status || 'SEARCHING_DRIVER').toLowerCase().replaceAll('_', ' ');
}

function canCancel(status) {
  return ['PENDING_PAYMENT', 'CONFIRMED', 'SEARCHING_DRIVER', 'ASSIGNED', 'DRIVER_ARRIVING'].includes(String(status || '').toUpperCase());
}

export default function OrdersModal({ orders, onCancelOrder, busyOrderId, actionError, onStartBooking, onClose }) {
  const [filter, setFilter] = useState('all');
  const filteredOrders = useMemo(() => orders.filter((order) => filter === 'all' || orderGroup(order.status) === filter), [filter, orders]);
  const emptyCopy = {
    all: ['No requests yet', 'Freight requests you submit will appear here.'],
    active: ['No active requests', 'There are no requests in progress for this profile.'],
    completed: ['No completed deliveries', 'Completed delivery requests will appear here.'],
    cancelled: ['No cancelled requests', 'Cancelled freight requests will appear here.'],
  }[filter];

  return <Modal eyebrow="PORTEX BOOKINGS" title="Your requests" subtitle="Bookings connected to your customer profile" onClose={onClose}><div className="order-tabs" role="tablist" aria-label="Filter freight requests">{TABS.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={filter === tab.id} className={`order-tab ${filter === tab.id ? 'is-active' : ''}`} onClick={() => setFilter(tab.id)}><span>{tab.label}</span>{tab.id === 'all' ? <b>{orders.length}</b> : orders.filter((order) => orderGroup(order.status) === tab.id).length > 0 ? <b>{orders.filter((order) => orderGroup(order.status) === tab.id).length}</b> : null}</button>)}</div>{actionError ? <p className="booking-error" role="alert">{actionError}</p> : null}{filteredOrders.length === 0 ? <div className="empty-state"><span className="empty-state__icon"><Icon name="box" size={24} /></span><h3>{emptyCopy[0]}</h3><p>{emptyCopy[1]}</p><button className="button button--primary" type="button" onClick={onStartBooking}>Start a request <Icon name="arrow" size={16} /></button></div> : <div className="order-list">{filteredOrders.map((order) => <article key={order.id} className="order-item"><div className="order-item__top"><div><strong>{order.vehicleName || order.vehicle || 'Freight vehicle'}</strong><span>{order.bookingNumber || order.id}</span></div><span className={`order-status order-status--${orderGroup(order.status)}`}>{statusLabel(order.status)}</span></div><p className="order-item__route">{order.pickupAddress || order.pickup} → {order.dropAddress || order.drop}</p><div className="order-item__meta"><span>{order.pickupWindow || order.dispatchedAt || 'Pickup time to be confirmed'}</span><strong>₹{Number(order.fare || order.totalAmount || 0).toLocaleString('en-IN')}</strong></div>{canCancel(order.status) ? <div className="order-item__actions"><button type="button" disabled={busyOrderId === order.id} onClick={() => onCancelOrder(order.id)}>{busyOrderId === order.id ? 'Cancelling…' : 'Cancel request'}</button></div> : null}</article>)}</div>}</Modal>;
}
