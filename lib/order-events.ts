import { Duration, RemovalPolicy } from 'aws-cdk-lib';
import { EventBus, Rule } from 'aws-cdk-lib/aws-events';
import { SqsQueue } from 'aws-cdk-lib/aws-events-targets';
import { Grant, type IGrantable } from 'aws-cdk-lib/aws-iam';
import { Key } from 'aws-cdk-lib/aws-kms';
import { Topic } from 'aws-cdk-lib/aws-sns';
import { SqsSubscription } from 'aws-cdk-lib/aws-sns-subscriptions';
import { Queue, QueueEncryption } from 'aws-cdk-lib/aws-sqs';
import { Construct } from 'constructs';
import { ORDER_EVENT_SOURCE } from '../src/adapters/secondary/eventbridge-order-event-publisher';

export type PublisherChoice = 'eventbridge' | 'sns';

export const toPublisherChoice = (value: unknown): PublisherChoice => {
  if (value === undefined || value === 'eventbridge') return 'eventbridge';
  if (value === 'sns') return 'sns';
  throw new Error(`publisher must be 'eventbridge' or 'sns', not '${String(value)}'`);
};

export interface OrderEventsProps {
  readonly publisher: PublisherChoice;
}

interface Channel {
  readonly environment: Record<string, string>;
  readonly grantPublish: (grantee: IGrantable) => void;
}

/**
 * Where order events go. Either a custom EventBridge bus or an SNS topic,
 * both delivering to a queue you can read to see the events arrive.
 */
export class OrderEvents extends Construct {
  readonly environment: Record<string, string>;
  readonly queue: Queue;
  private readonly channel: Channel;

  constructor(scope: Construct, id: string, { publisher }: OrderEventsProps) {
    super(scope, id);
    this.queue = this.createQueue();
    this.channel =
      publisher === 'eventbridge' ? this.createEventBridgeChannel() : this.createSnsChannel();
    this.environment = { ORDER_EVENTS_PUBLISHER: publisher, ...this.channel.environment };
  }

  /** Grants publish rights on the chosen channel only. */
  grantPublish(grantee: IGrantable): void {
    this.channel.grantPublish(grantee);
  }

  private createEventBridgeChannel(): Channel {
    const bus = new EventBus(this, 'Bus');
    new Rule(this, 'ToQueue', {
      eventBus: bus,
      eventPattern: { source: [ORDER_EVENT_SOURCE] },
      targets: [new SqsQueue(this.queue)],
    });
    return {
      environment: { EVENT_BUS_NAME: bus.eventBusName },
      grantPublish: (grantee) => bus.grantPutEventsTo(grantee),
    };
  }

  private createSnsChannel(): Channel {
    const masterKey = new Key(this, 'TopicKey', {
      enableKeyRotation: true,
      removalPolicy: RemovalPolicy.DESTROY,
      pendingWindow: Duration.days(7),
    });
    const topic = new Topic(this, 'Topic', { masterKey, enforceSSL: true });
    topic.addSubscription(new SqsSubscription(this.queue, { rawMessageDelivery: true }));
    return {
      environment: { TOPIC_ARN: topic.topicArn },
      grantPublish: (grantee): void => {
        // topic.grantPublish() would add kms:GenerateDataKey*, so grant the exact actions instead.
        Grant.addToPrincipal({ grantee, actions: ['sns:Publish'], resourceArns: [topic.topicArn] });
        masterKey.grant(grantee, 'kms:GenerateDataKey', 'kms:Decrypt');
      },
    };
  }

  private createQueue(): Queue {
    const queueProps = {
      encryption: QueueEncryption.SQS_MANAGED,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
    };
    const deadLetterQueue = new Queue(this, 'DeadLetterQueue', queueProps);
    return new Queue(this, 'Queue', {
      ...queueProps,
      deadLetterQueue: { queue: deadLetterQueue, maxReceiveCount: 5 },
    });
  }
}
