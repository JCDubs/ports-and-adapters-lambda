import { PutEventsCommand, type EventBridgeClient } from '@aws-sdk/client-eventbridge';
import type { OrderEvent } from '../../domain/order-events';
import type { OrderEventPublisher } from '../../ports/order-event-publisher';

export const ORDER_EVENT_SOURCE = 'orders.service';

export class EventBridgeOrderEventPublisher implements OrderEventPublisher {
  constructor(
    private readonly client: EventBridgeClient,
    private readonly eventBusName: string,
  ) {}

  async publish(event: OrderEvent): Promise<void> {
    const result = await this.client.send(
      new PutEventsCommand({
        Entries: [
          {
            EventBusName: this.eventBusName,
            Source: ORDER_EVENT_SOURCE,
            DetailType: event.type,
            Detail: JSON.stringify(event),
          },
        ],
      }),
    );
    // PutEvents reports per-entry failures in the response rather than throwing.
    if (result.FailedEntryCount) {
      const reason = result.Entries?.[0]?.ErrorMessage ?? 'unknown error';
      throw new Error(`EventBridge rejected ${event.type} for order ${event.orderId}: ${reason}`);
    }
  }
}
