import { placeOrder, type Order, type OrderLine } from '../domain/order';
import type { Clock } from '../ports/clock';
import type { IdGenerator } from '../ports/id-generator';
import type { OrderEventPublisher } from '../ports/order-event-publisher';
import type { OrderRepository } from '../ports/order-repository';

export interface PlaceOrderCommand {
  readonly customerId: string;
  readonly lines: readonly OrderLine[];
}

export class PlaceOrderUseCase {
  constructor(
    private readonly orders: OrderRepository,
    private readonly events: OrderEventPublisher,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  async execute({ customerId, lines }: PlaceOrderCommand): Promise<Order> {
    const { order, event } = placeOrder(this.ids.next(), customerId, lines, this.clock.now());
    await this.orders.save(order);
    await this.events.publish(event);
    return order;
  }
}
