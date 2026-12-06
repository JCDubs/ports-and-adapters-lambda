import type { Order, OrderLine, OrderStatus } from './order';

export type OrderEventType = 'OrderPlaced' | 'OrderCancelled';

/**
 * A smart event: it carries the order's state, version and updatedAt, so a
 * consumer can ignore anything older than what it has already seen.
 */
export interface OrderEvent {
  readonly type: OrderEventType;
  readonly orderId: string;
  readonly customerId: string;
  readonly status: OrderStatus;
  readonly lines: readonly OrderLine[];
  readonly version: number;
  readonly updatedAt: string;
}

export const toOrderEvent = (type: OrderEventType, order: Order): OrderEvent => ({
  type,
  orderId: order.id,
  customerId: order.customerId,
  status: order.status,
  lines: order.lines,
  version: order.version,
  updatedAt: order.updatedAt,
});
