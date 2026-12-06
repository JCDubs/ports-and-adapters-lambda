#!/usr/bin/env node
import { App, Validations } from 'aws-cdk-lib';
import { AwsSolutionsChecks } from 'cdk-nag';
import { toPublisherChoice } from '../lib/order-events';
import { OrdersStack } from '../lib/orders-stack';

const app = new App();

// Swap the publisher with `npx cdk deploy -c publisher=sns`. Defaults to EventBridge.
const publisher = toPublisherChoice(app.node.tryGetContext('publisher'));

new OrdersStack(app, 'PortsAndAdaptersLambdaStack', {
  publisher,
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },
});

// Fail synth on any unacknowledged AWS Solutions finding.
Validations.of(app).addPlugins(new AwsSolutionsChecks(app, { verbose: true }));
