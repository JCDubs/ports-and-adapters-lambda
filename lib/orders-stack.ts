import { CfnOutput, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import { AttributeType, Billing, TableV2 } from 'aws-cdk-lib/aws-dynamodb';
import type { Construct } from 'constructs';
import { OrderEvents, type PublisherChoice } from './order-events';
import { OrderFunction } from './order-function';
import { OrdersApi } from './orders-api';

export interface OrdersStackProps extends StackProps {
  readonly publisher: PublisherChoice;
}

export class OrdersStack extends Stack {
  constructor(scope: Construct, id: string, props: OrdersStackProps) {
    super(scope, id, props);

    const table = new TableV2(this, 'OrdersTable', {
      partitionKey: { name: 'pk', type: AttributeType.STRING },
      billing: Billing.onDemand(),
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      removalPolicy: RemovalPolicy.DESTROY,
    });
    const events = new OrderEvents(this, 'OrderEvents', { publisher: props.publisher });
    const environment = { TABLE_NAME: table.tableName, ...events.environment };

    const placeOrder = new OrderFunction(this, 'PlaceOrder', {
      handlerFile: 'place-order-handler.ts',
      environment,
    }).function;
    const cancelOrder = new OrderFunction(this, 'CancelOrder', {
      handlerFile: 'cancel-order-handler.ts',
      environment,
    }).function;

    // Least privilege: each function gets the table actions it uses, and
    // publish rights on the chosen channel only.
    table.grant(placeOrder, 'dynamodb:PutItem');
    table.grant(cancelOrder, 'dynamodb:GetItem', 'dynamodb:PutItem');
    events.grantPublish(placeOrder);
    events.grantPublish(cancelOrder);

    const api = new OrdersApi(this, 'OrdersApi', { placeOrder, cancelOrder });

    new CfnOutput(this, 'ApiUrl', { value: api.url });
    new CfnOutput(this, 'OrdersTableName', { value: table.tableName });
    new CfnOutput(this, 'OrderEventsQueueUrl', { value: events.queue.queueUrl });
  }
}
