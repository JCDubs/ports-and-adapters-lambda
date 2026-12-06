import { EventBridgeClient, PutEventsCommand } from '@aws-sdk/client-eventbridge';
import { mockClient } from 'aws-sdk-client-mock';
import { EventBridgeOrderEventPublisher } from '../../src/adapters/secondary/eventbridge-order-event-publisher';
import { placeOrder } from '../../src/domain/order';

describe('EventBridgeOrderEventPublisher', () => {
  const client = new EventBridgeClient({});
  const eventBridge = mockClient(client);
  const publisher = new EventBridgeOrderEventPublisher(client, 'orders-bus');
  const { event } = placeOrder(
    'order-1',
    'customer-1',
    [{ sku: 'TEA-001', quantity: 2 }],
    new Date('2026-12-01T09:00:00.000Z'),
  );

  beforeEach(() => eventBridge.reset());

  it('puts the event on the bus with its type as the detail type', async () => {
    eventBridge.on(PutEventsCommand).resolves({ FailedEntryCount: 0, Entries: [{ EventId: '1' }] });

    await publisher.publish(event);

    expect(eventBridge.commandCalls(PutEventsCommand)[0]?.args[0].input).toEqual({
      Entries: [
        {
          EventBusName: 'orders-bus',
          Source: 'orders.service',
          DetailType: 'OrderPlaced',
          Detail: JSON.stringify(event),
        },
      ],
    });
  });

  it('throws when EventBridge rejects the entry', async () => {
    eventBridge.on(PutEventsCommand).resolves({
      FailedEntryCount: 1,
      Entries: [{ ErrorCode: 'InternalFailure', ErrorMessage: 'try again' }],
    });

    await expect(publisher.publish(event)).rejects.toThrow(
      'EventBridge rejected OrderPlaced for order order-1: try again',
    );
  });
});
