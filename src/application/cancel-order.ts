import { cancelOrder, type Order } from '../domain/order';
import type { Clock } from '../ports/clock';
import type { OrderEventPublisher } from '../ports/order-event-publisher';
import type { OrderRepository } from '../ports/order-repository';

export class OrderNotFoundError extends Error {
  constructor(orderId: string) {
    super(`Order ${orderId} doesn't exist`);
    this.name = 'OrderNotFoundError';
  }
}

export class CancelOrderUseCase {
  constructor(
    private readonly orders: OrderRepository,
    private readonly events: OrderEventPublisher,
    private readonly clock: Clock,
  ) {}

  async execute(orderId: string): Promise<Order> {
    const current = await this.orders.get(orderId);
    if (!current) {
      throw new OrderNotFoundError(orderId);
    }
    const { order, event } = cancelOrder(current, this.clock.now());
    await this.orders.save(order);
    await this.events.publish(event);
    return order;
  }
}
