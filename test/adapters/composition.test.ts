import { createEventPublisher } from '../../src/adapters/primary/composition';
import { EventBridgeOrderEventPublisher } from '../../src/adapters/secondary/eventbridge-order-event-publisher';
import { SnsOrderEventPublisher } from '../../src/adapters/secondary/sns-order-event-publisher';

describe('createEventPublisher', () => {
  it('uses EventBridge when ORDER_EVENTS_PUBLISHER is eventbridge', () => {
    const publisher = createEventPublisher({
      ORDER_EVENTS_PUBLISHER: 'eventbridge',
      EVENT_BUS_NAME: 'orders-bus',
    });

    expect(publisher).toBeInstanceOf(EventBridgeOrderEventPublisher);
  });

  it('uses SNS when ORDER_EVENTS_PUBLISHER is sns', () => {
    const publisher = createEventPublisher({
      ORDER_EVENTS_PUBLISHER: 'sns',
      TOPIC_ARN: 'arn:aws:sns:eu-west-2:000000000000:orders',
    });

    expect(publisher).toBeInstanceOf(SnsOrderEventPublisher);
  });

  it('fails fast when the chosen publisher is missing its setting', () => {
    expect(() => createEventPublisher({ ORDER_EVENTS_PUBLISHER: 'sns' })).toThrow(
      'TOPIC_ARN must be set',
    );
  });

  it('fails fast on an unknown publisher', () => {
    expect(() => createEventPublisher({ ORDER_EVENTS_PUBLISHER: 'carrier-pigeon' })).toThrow(
      'Unknown ORDER_EVENTS_PUBLISHER: carrier-pigeon',
    );
  });
});
