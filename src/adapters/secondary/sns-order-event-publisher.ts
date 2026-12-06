import { PublishCommand, type SNSClient } from '@aws-sdk/client-sns';
import type { OrderEvent } from '../../domain/order-events';
import type { OrderEventPublisher } from '../../ports/order-event-publisher';

export class SnsOrderEventPublisher implements OrderEventPublisher {
  constructor(
    private readonly client: SNSClient,
    private readonly topicArn: string,
  ) {}

  async publish(event: OrderEvent): Promise<void> {
    await this.client.send(
      new PublishCommand({
        TopicArn: this.topicArn,
        Message: JSON.stringify(event),
        // Lets subscribers filter on the event type without parsing the body.
        MessageAttributes: { eventType: { DataType: 'String', StringValue: event.type } },
      }),
    );
  }
}
