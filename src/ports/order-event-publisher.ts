import type { OrderEvent } from '../domain/order-events';

/** Driven port for telling the rest of the world that an order changed. */
export interface OrderEventPublisher {
  publish(event: OrderEvent): Promise<void>;
}
