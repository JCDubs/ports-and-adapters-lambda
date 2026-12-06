import { InvalidOrderError, OrderNotCancellableError } from '../../src/domain/errors';
import { cancelOrder, placeOrder, type OrderLine } from '../../src/domain/order';

const placedAt = new Date('2026-12-01T09:00:00.000Z');
const cancelledAt = new Date('2026-12-01T09:05:00.000Z');
const lines: OrderLine[] = [{ sku: 'TEA-001', quantity: 2 }];

describe('placeOrder', () => {
  it('creates a placed order at version 1 and an OrderPlaced event', () => {
    const { order, event } = placeOrder('order-1', 'customer-1', lines, placedAt);

    expect(order).toEqual({
      id: 'order-1',
      customerId: 'customer-1',
      lines,
      status: 'PLACED',
      version: 1,
      updatedAt: '2026-12-01T09:00:00.000Z',
    });
    expect(event).toEqual({
      type: 'OrderPlaced',
      orderId: 'order-1',
      customerId: 'customer-1',
      status: 'PLACED',
      lines,
      version: 1,
      updatedAt: '2026-12-01T09:00:00.000Z',
    });
  });

  it.each([
    ['no customer', ' ', lines],
    ['no lines', 'customer-1', []],
    ['a blank SKU', 'customer-1', [{ sku: ' ', quantity: 1 }]],
    ['a zero quantity', 'customer-1', [{ sku: 'TEA-001', quantity: 0 }]],
    ['a fractional quantity', 'customer-1', [{ sku: 'TEA-001', quantity: 1.5 }]],
  ])('rejects an order with %s', (_case, customerId, orderLines) => {
    expect(() => placeOrder('order-1', customerId, orderLines, placedAt)).toThrow(
      InvalidOrderError,
    );
  });
});

describe('cancelOrder', () => {
  const { order: placed } = placeOrder('order-1', 'customer-1', lines, placedAt);

  it('cancels a placed order, bumping the version and updatedAt', () => {
    const { order, event } = cancelOrder(placed, cancelledAt);

    expect(order).toMatchObject({
      status: 'CANCELLED',
      version: 2,
      updatedAt: '2026-12-01T09:05:00.000Z',
    });
    expect(event).toMatchObject({
      type: 'OrderCancelled',
      orderId: 'order-1',
      version: 2,
      updatedAt: '2026-12-01T09:05:00.000Z',
    });
  });

  it('refuses to cancel an order that is already cancelled', () => {
    const { order: cancelled } = cancelOrder(placed, cancelledAt);

    expect(() => cancelOrder(cancelled, cancelledAt)).toThrow(OrderNotCancellableError);
  });
});
