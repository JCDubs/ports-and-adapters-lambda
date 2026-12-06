import type { Order } from '../../../domain/order';
import { OrderVersionConflictError, type OrderRepository } from '../../../ports/order-repository';

/** Keeps orders in a Map, with the same version rule as the DynamoDB adapter. */
export class InMemoryOrderRepository implements OrderRepository {
  private readonly orders = new Map<string, Order>();

  async get(orderId: string): Promise<Order | undefined> {
    return this.orders.get(orderId);
  }

  async save(order: Order): Promise<void> {
    const storedVersion = this.orders.get(order.id)?.version ?? 0;
    if (storedVersion !== order.version - 1) {
      throw new OrderVersionConflictError(order.id, order.version);
    }
    this.orders.set(order.id, order);
  }
}
