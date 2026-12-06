import { InvalidOrderError, OrderNotCancellableError } from './errors';
import { toOrderEvent, type OrderEvent } from './order-events';

export type OrderStatus = 'PLACED' | 'CANCELLED';

export interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
}

export interface Order {
  readonly id: string;
  readonly customerId: string;
  readonly lines: readonly OrderLine[];
  readonly status: OrderStatus;
  readonly version: number;
  readonly updatedAt: string;
}

/** Every change to an order produces the new state and the event that describes it. */
export interface OrderChange {
  readonly order: Order;
  readonly event: OrderEvent;
}

export const placeOrder = (
  id: string,
  customerId: string,
  lines: readonly OrderLine[],
  now: Date,
): OrderChange => {
  assertValidOrder(customerId, lines);
  const order: Order = {
    id,
    customerId,
    lines,
    status: 'PLACED',
    version: 1,
    updatedAt: now.toISOString(),
  };
  return { order, event: toOrderEvent('OrderPlaced', order) };
};

export const cancelOrder = (order: Order, now: Date): OrderChange => {
  if (order.status !== 'PLACED') {
    throw new OrderNotCancellableError(order.id, order.status);
  }
  const cancelled: Order = {
    ...order,
    status: 'CANCELLED',
    version: order.version + 1,
    updatedAt: now.toISOString(),
  };
  return { order: cancelled, event: toOrderEvent('OrderCancelled', cancelled) };
};

const assertValidOrder = (customerId: string, lines: readonly OrderLine[]): void => {
  if (customerId.trim().length === 0) {
    throw new InvalidOrderError('An order needs a customer');
  }
  if (lines.length === 0) {
    throw new InvalidOrderError('An order needs at least one line');
  }
  if (!lines.every(isValidLine)) {
    throw new InvalidOrderError('Every line needs a SKU and a whole, positive quantity');
  }
};

const isValidLine = ({ sku, quantity }: OrderLine): boolean =>
  sku.trim().length > 0 && Number.isInteger(quantity) && quantity > 0;
