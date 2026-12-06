import { ConditionalCheckFailedException, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDbOrderRepository } from '../../src/adapters/secondary/dynamodb-order-repository';
import { cancelOrder, placeOrder } from '../../src/domain/order';
import { OrderVersionConflictError } from '../../src/ports/order-repository';

describe('DynamoDbOrderRepository', () => {
  const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));
  const dynamo = mockClient(client);
  const repository = new DynamoDbOrderRepository(client, 'orders');
  const now = new Date('2026-12-01T09:00:00.000Z');
  const { order: placed } = placeOrder(
    'order-1',
    'customer-1',
    [{ sku: 'TEA-001', quantity: 2 }],
    now,
  );
  const { order: cancelled } = cancelOrder(placed, now);

  beforeEach(() => dynamo.reset());

  it('only writes a new order if it does not exist yet', async () => {
    dynamo.on(PutCommand).resolves({});

    await repository.save(placed);

    expect(dynamo.commandCalls(PutCommand)[0]?.args[0].input).toEqual({
      TableName: 'orders',
      Item: { pk: 'ORDER#order-1', ...placed },
      ConditionExpression: 'attribute_not_exists(pk)',
    });
  });

  it('only writes a changed order if the stored version is the one before it', async () => {
    dynamo.on(PutCommand).resolves({});

    await repository.save(cancelled);

    expect(dynamo.commandCalls(PutCommand)[0]?.args[0].input).toMatchObject({
      ConditionExpression: '#version = :expectedVersion',
      ExpressionAttributeNames: { '#version': 'version' },
      ExpressionAttributeValues: { ':expectedVersion': 1 },
    });
  });

  it('turns a failed condition into a version conflict', async () => {
    dynamo
      .on(PutCommand)
      .rejects(new ConditionalCheckFailedException({ message: 'failed', $metadata: {} }));

    await expect(repository.save(cancelled)).rejects.toThrow(OrderVersionConflictError);
  });

  it('lets any other DynamoDB error through', async () => {
    dynamo.on(PutCommand).rejects(new Error('throttled'));

    await expect(repository.save(placed)).rejects.toThrow('throttled');
  });

  it('reads an order back without the table key', async () => {
    dynamo
      .on(GetCommand, { TableName: 'orders', Key: { pk: 'ORDER#order-1' } })
      .resolves({ Item: { pk: 'ORDER#order-1', ...placed } });

    expect(await repository.get('order-1')).toEqual(placed);
  });

  it('returns undefined for an order that does not exist', async () => {
    dynamo.on(GetCommand).resolves({});

    expect(await repository.get('order-404')).toBeUndefined();
  });
});
