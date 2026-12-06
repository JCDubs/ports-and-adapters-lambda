import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { mockClient } from 'aws-sdk-client-mock';
import { SnsOrderEventPublisher } from '../../src/adapters/secondary/sns-order-event-publisher';
import { placeOrder } from '../../src/domain/order';

describe('SnsOrderEventPublisher', () => {
  const client = new SNSClient({});
  const sns = mockClient(client);
  const publisher = new SnsOrderEventPublisher(client, 'arn:aws:sns:eu-west-2:000000000000:orders');
  const { event } = placeOrder(
    'order-1',
    'customer-1',
    [{ sku: 'TEA-001', quantity: 2 }],
    new Date('2026-12-01T09:00:00.000Z'),
  );

  beforeEach(() => sns.reset());

  it('publishes the event as JSON with its type as a message attribute', async () => {
    sns.on(PublishCommand).resolves({ MessageId: '1' });

    await publisher.publish(event);

    expect(sns.commandCalls(PublishCommand)[0]?.args[0].input).toEqual({
      TopicArn: 'arn:aws:sns:eu-west-2:000000000000:orders',
      Message: JSON.stringify(event),
      MessageAttributes: { eventType: { DataType: 'String', StringValue: 'OrderPlaced' } },
    });
  });
});
