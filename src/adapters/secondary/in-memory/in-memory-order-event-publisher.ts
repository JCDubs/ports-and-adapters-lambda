import type { OrderEvent } from '../../../domain/order-events';
import type { OrderEventPublisher } from '../../../ports/order-event-publisher';

/** Records every event so a test can assert on what was published. */
export class InMemoryOrderEventPublisher implements OrderEventPublisher {
  readonly published: OrderEvent[] = [];

  async publish(event: OrderEvent): Promise<void> {
    this.published.push(event);
  }
}
