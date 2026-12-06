import type { Order } from '../domain/order';

/**
 * Driven port for storing orders. save() uses optimistic concurrency: it only
 * succeeds if the stored order is still at `order.version - 1` (or doesn't
 * exist yet when `order.version` is 1).
 */
export interface OrderRepository {
  get(orderId: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}

export class OrderVersionConflictError extends Error {
  constructor(orderId: string, version: number) {
    super(`Order ${orderId} has changed since it was read, so version ${version} wasn't saved`);
    this.name = 'OrderVersionConflictError';
  }
}
