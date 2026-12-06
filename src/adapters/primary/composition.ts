import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { EventBridgeClient } from '@aws-sdk/client-eventbridge';
import { SNSClient } from '@aws-sdk/client-sns';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { Clock } from '../../ports/clock';
import type { IdGenerator } from '../../ports/id-generator';
import type { OrderEventPublisher } from '../../ports/order-event-publisher';
import type { OrderRepository } from '../../ports/order-repository';
import { DynamoDbOrderRepository } from '../secondary/dynamodb-order-repository';
import { EventBridgeOrderEventPublisher } from '../secondary/eventbridge-order-event-publisher';
import { SnsOrderEventPublisher } from '../secondary/sns-order-event-publisher';
import { systemClock } from '../secondary/system-clock';
import { uuidIdGenerator } from '../secondary/uuid-id-generator';

export type Environment = Readonly<Record<string, string | undefined>>;

export interface OrderAdapters {
  readonly orders: OrderRepository;
  readonly events: OrderEventPublisher;
  readonly clock: Clock;
  readonly ids: IdGenerator;
}

/** Wires the AWS adapters from the function's environment variables. */
export const createAdapters = (env: Environment): OrderAdapters => ({
  orders: new DynamoDbOrderRepository(
    DynamoDBDocumentClient.from(new DynamoDBClient({})),
    required(env, 'TABLE_NAME'),
  ),
  events: createEventPublisher(env),
  clock: systemClock,
  ids: uuidIdGenerator,
});

/** The only place that knows which publisher is in use. */
export const createEventPublisher = (env: Environment): OrderEventPublisher => {
  switch (env.ORDER_EVENTS_PUBLISHER) {
    case 'eventbridge':
      return new EventBridgeOrderEventPublisher(
        new EventBridgeClient({}),
        required(env, 'EVENT_BUS_NAME'),
      );
    case 'sns':
      return new SnsOrderEventPublisher(new SNSClient({}), required(env, 'TOPIC_ARN'));
    default:
      throw new Error(`Unknown ORDER_EVENTS_PUBLISHER: ${env.ORDER_EVENTS_PUBLISHER}`);
  }
};

const required = (env: Environment, name: string): string => {
  const value = env[name];
  if (!value) {
    throw new Error(`${name} must be set`);
  }
  return value;
};
