import { App, Validations } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { AwsSolutionsChecks } from 'cdk-nag';
import { toPublisherChoice, type PublisherChoice } from '../../lib/order-events';
import { OrdersStack } from '../../lib/orders-stack';

const synth = (publisher: PublisherChoice): Template =>
  Template.fromStack(new OrdersStack(new App(), 'TestStack', { publisher }));

describe('OrdersStack', () => {
  const template = synth('eventbridge');

  it('creates an on-demand orders table with point-in-time recovery', () => {
    template.hasResourceProperties('AWS::DynamoDB::GlobalTable', {
      BillingMode: 'PAY_PER_REQUEST',
      KeySchema: [{ AttributeName: 'pk', KeyType: 'HASH' }],
      Replicas: Match.arrayWith([
        Match.objectLike({
          PointInTimeRecoverySpecification: { PointInTimeRecoveryEnabled: true },
        }),
      ]),
    });
  });

  it('creates two ARM64 functions', () => {
    template.resourcePropertiesCountIs(
      'AWS::Lambda::Function',
      {
        Architectures: ['arm64'],
        Environment: { Variables: Match.objectLike({ TABLE_NAME: Match.anyValue() }) },
      },
      2,
    );
  });

  it('exposes both routes behind IAM auth', () => {
    for (const routeKey of ['POST /orders', 'POST /orders/{orderId}/cancel']) {
      template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
        RouteKey: routeKey,
        AuthorizationType: 'AWS_IAM',
      });
    }
  });

  it('gives the place order function PutItem only', () => {
    template.hasResourceProperties('AWS::IAM::Policy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({ Action: 'dynamodb:PutItem', Effect: 'Allow' }),
        ]),
      },
    });
  });
});

describe.each<[PublisherChoice, string, string]>([
  ['eventbridge', 'AWS::Events::EventBus', 'AWS::SNS::Topic'],
  ['sns', 'AWS::SNS::Topic', 'AWS::Events::EventBus'],
])('OrdersStack with publisher %s', (publisher, chosen, other) => {
  const template = synth(publisher);

  it(`creates a ${chosen} and no ${other}`, () => {
    template.resourceCountIs(chosen, 1);
    template.resourceCountIs(other, 0);
  });

  it('tells the functions which publisher to use', () => {
    template.resourcePropertiesCountIs(
      'AWS::Lambda::Function',
      {
        Environment: {
          Variables: Match.objectLike({ ORDER_EVENTS_PUBLISHER: publisher }),
        },
      },
      2,
    );
  });

  it('delivers events to the inspection queue', () => {
    if (publisher === 'eventbridge') {
      template.hasResourceProperties('AWS::Events::Rule', {
        EventPattern: { source: ['orders.service'] },
        Targets: Match.arrayWith([Match.objectLike({ Arn: Match.anyValue() })]),
      });
    } else {
      template.hasResourceProperties('AWS::SNS::Subscription', {
        Protocol: 'sqs',
        RawMessageDelivery: true,
      });
    }
  });

  it('grants publish rights on the chosen channel only', () => {
    const publishAction = publisher === 'eventbridge' ? 'events:PutEvents' : 'sns:Publish';
    const otherAction = publisher === 'eventbridge' ? 'sns:Publish' : 'events:PutEvents';
    const policies = JSON.stringify(template.findResources('AWS::IAM::Policy'));

    expect(policies).toContain(publishAction);
    expect(policies).not.toContain(otherAction);
  });

  it('passes the cdk-nag AWS Solutions checks', () => {
    const nagApp = new App();
    new OrdersStack(nagApp, 'NagStack', { publisher });
    Validations.of(nagApp).addPlugins(new AwsSolutionsChecks(nagApp));

    expect(() => nagApp.synth()).not.toThrow();
  });
});

describe('toPublisherChoice', () => {
  it('defaults to eventbridge', () => {
    expect(toPublisherChoice(undefined)).toBe('eventbridge');
  });

  it('rejects anything other than eventbridge or sns', () => {
    expect(() => toPublisherChoice('kinesis')).toThrow("publisher must be 'eventbridge' or 'sns'");
  });
});
