import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import {
  GetCommand,
  PutCommand,
  type DynamoDBDocumentClient,
  type PutCommandInput,
} from '@aws-sdk/lib-dynamodb';
import type { Order, OrderLine, OrderStatus } from '../../domain/order';
import { OrderVersionConflictError, type OrderRepository } from '../../ports/order-repository';

type VersionCondition = Pick<
  PutCommandInput,
  'ConditionExpression' | 'ExpressionAttributeNames' | 'ExpressionAttributeValues'
>;

export class DynamoDbOrderRepository implements OrderRepository {
  constructor(
    private readonly client: DynamoDBDocumentClient,
    private readonly tableName: string,
  ) {}

  async get(orderId: string): Promise<Order | undefined> {
    const { Item } = await this.client.send(
      new GetCommand({ TableName: this.tableName, Key: { pk: orderKey(orderId) } }),
    );
    return Item ? toOrder(Item) : undefined;
  }

  async save(order: Order): Promise<void> {
    try {
      await this.client.send(
        new PutCommand({
          TableName: this.tableName,
          Item: { pk: orderKey(order.id), ...order },
          ...versionCondition(order.version),
        }),
      );
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) {
        throw new OrderVersionConflictError(order.id, order.version);
      }
      throw error;
    }
  }
}

/** A new order must not exist yet. A changed order must still be at the version we read. */
const versionCondition = (version: number): VersionCondition =>
  version === 1
    ? { ConditionExpression: 'attribute_not_exists(pk)' }
    : {
        ConditionExpression: '#version = :expectedVersion',
        ExpressionAttributeNames: { '#version': 'version' },
        ExpressionAttributeValues: { ':expectedVersion': version - 1 },
      };

const orderKey = (orderId: string): string => `ORDER#${orderId}`;

const toOrder = (item: Record<string, unknown>): Order => ({
  id: String(item.id),
  customerId: String(item.customerId),
  lines: item.lines as OrderLine[],
  status: item.status as OrderStatus,
  version: Number(item.version),
  updatedAt: String(item.updatedAt),
});
