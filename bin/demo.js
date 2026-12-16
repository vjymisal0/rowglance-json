'use strict';

function demo() {
  const orders = Array.from({ length: 1000 }, (_, i) => ({
    id: 'ORD-' + (i + 1001),
    price: i === 41 ? 42 : (i % 49) + 3,
    updatedAt: '2026-12-14T09:00:00Z'
  }));
  const next = [...orders].reverse().map(order => ({
    ...order,
    price: order.id === 'ORD-1042' ? 52.5 : order.price,
    updatedAt: '2026-12-15T09:00:00Z'
  }));
  return {
    before: { data: { orders } },
    after: { data: { orders: next } },
    options: { rows: 'data.orders', key: 'id', ignore: ['updatedAt'] }
  };
}

exports.demo = demo;
