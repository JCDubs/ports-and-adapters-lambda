# 🧭 Ports and Adapters in a TypeScript Lambda, Without the Ceremony

[![ci](https://github.com/JCDubs/ports-and-adapters-lambda/actions/workflows/ci.yml/badge.svg)](https://github.com/JCDubs/ports-and-adapters-lambda/actions/workflows/ci.yml)

Companion code for my blog post **[🧭 Ports and Adapters in a TypeScript Lambda, Without the Ceremony](https://jcdubs.com/blog/ports-and-adapters-lambda)**.

Hexagonal architecture doesn't need ten layers of Java. This repo is a small order service that shows ports and adapters in a TypeScript Lambda: a domain core with the business rules, a handful of interfaces, and adapters you can swap. The tests run the use cases against in-memory adapters, so there's no AWS in sight, and the event publisher switches from EventBridge to SNS with one bit of CDK context. The domain and use cases don't change at all.

<!-- JCDubs: add a line on why you built this, from your own work, once the post's intro is written. -->

## What's in here

- **An order service** with two use cases: place an order and cancel it. Only a placed order can be cancelled.
- **Smart events**: every order and every `OrderPlaced` or `OrderCancelled` event carries a `version` and an `updatedAt`, so consumers can ignore anything older than what they've already seen. There's more on that in [You Don't Need Ordered Events, You Need Smart Events](https://jcdubs.com/blog/you-dont-need-ordered-events-smart-events).
- **Four ports**: `OrderRepository`, `OrderEventPublisher`, `Clock` and `IdGenerator`. They're plain TypeScript interfaces.
- **Secondary adapters**: a DynamoDB repository with optimistic concurrency (a conditional write on `version`), EventBridge and SNS publishers, a system clock and a `crypto.randomUUID` id generator.
- **In-memory adapters** in `src/adapters/secondary/in-memory/`. They're adapters like any other, so they live next to the AWS ones, and the unit tests use them instead of mocks.
- **Primary adapters**: API Gateway HTTP API handlers for `POST /orders` and `POST /orders/{orderId}/cancel`. Each handler file is a thin composition root, wired once outside the handler function.
- **A swappable publisher**: the CDK stack takes `publisher: 'eventbridge' | 'sns'` from context and grants the functions publish rights on that channel only.
- **Tests**: use case and domain tests with in-memory adapters, adapter tests with [aws-sdk-client-mock](https://github.com/m-radzikowski/aws-sdk-client-mock), CDK assertions for both publishers and the cdk-nag checks.
- **CI** with GitHub Actions: format, lint, type check, test and `cdk synth` for both publishers on every push and pull request.

## Project layout

```text
bin/app.ts                              # CDK app entry point (cdk-nag and the publisher choice)
lib/orders-stack.ts                     # table, functions, grants and outputs
lib/order-events.ts                     # EventBridge bus or SNS topic, plus a queue to watch events arrive
lib/order-function.ts                   # a Node.js Lambda function with its own log group
lib/orders-api.ts                       # HTTP API with IAM auth, access logs and throttling
src/domain/                             # Order, its rules and its events. No AWS, no I/O
src/application/                        # PlaceOrderUseCase and CancelOrderUseCase
src/ports/                              # the interfaces the use cases depend on
src/adapters/primary/                   # Lambda handlers (composition roots) and HTTP mapping
src/adapters/secondary/                 # DynamoDB, EventBridge, SNS, clock and id adapters
src/adapters/secondary/in-memory/       # in-memory adapters for tests
test/unit/                              # domain and use case tests, in-memory adapters only
test/adapters/                          # adapter tests with aws-sdk-client-mock
test/infra/                             # CDK assertion and cdk-nag tests for both publishers
```

## How the publisher swap works

The stack reads `publisher` from CDK context and sets `ORDER_EVENTS_PUBLISHER` on both functions. `createEventPublisher` in `src/adapters/primary/composition.ts` is the only code that reads it:

| `-c publisher=` | Infrastructure                         | Adapter                          | IAM grant                                |
| --------------- | -------------------------------------- | -------------------------------- | ---------------------------------------- |
| `eventbridge`   | Custom event bus and a rule            | `EventBridgeOrderEventPublisher` | `events:PutEvents` on the bus            |
| `sns`           | KMS-encrypted topic and a subscription | `SnsOrderEventPublisher`         | `sns:Publish` on the topic, plus the key |

Either way, events land on the same SQS queue so you can see them arrive.

## Prerequisites

- Node.js 24 or later (`nvm use` picks up `.nvmrc`)
- An AWS account and credentials configured for the AWS CLI v2
- The account and region bootstrapped for the CDK: `npx cdk bootstrap`
- `curl` 7.75 or later (for `--aws-sigv4`) and `jq`

## Getting started

```bash
git clone https://github.com/JCDubs/ports-and-adapters-lambda.git
cd ports-and-adapters-lambda
npm ci
npm run verify   # format, lint, type check, test and synth for both publishers
```

## Deploy and try it

Deploy with EventBridge (the default). The examples use eu-west-2, but any region works:

```bash
export AWS_REGION=eu-west-2
npm run deploy
```

The API uses IAM auth, so requests are signed with your AWS credentials. Grab the stack outputs and your credentials first:

```bash
output() {
  aws cloudformation describe-stacks --stack-name PortsAndAdaptersLambdaStack \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}
API_URL=$(output ApiUrl)
QUEUE_URL=$(output OrderEventsQueueUrl)
eval "$(aws configure export-credentials --format env)"

signed_post() {
  curl -s -X POST "${API_URL}$1" \
    --aws-sigv4 "aws:amz:${AWS_REGION}:execute-api" \
    --user "${AWS_ACCESS_KEY_ID}:${AWS_SECRET_ACCESS_KEY}" \
    -H "x-amz-security-token: ${AWS_SESSION_TOKEN}" \
    -H 'content-type: application/json' \
    -d "${2:-}"
}
```

Place an order, then cancel it:

```bash
ORDER_ID=$(signed_post orders '{"customerId":"customer-1","lines":[{"sku":"TEA-001","quantity":2}]}' | jq -r .id)
signed_post "orders/${ORDER_ID}/cancel" | jq
```

Cancelling it a second time breaks the domain rule, so you get a `409`:

```bash
signed_post "orders/${ORDER_ID}/cancel" | jq
```

Read the events off the queue. Each one carries the order's `version` and `updatedAt`:

```bash
aws sqs receive-message --queue-url "$QUEUE_URL" --max-number-of-messages 10 \
  --wait-time-seconds 5 --query 'Messages[].Body' --output text
```

With EventBridge, the order event is in the `detail` of each message.

### Swap to SNS

Redeploy with the other publisher. Only the infrastructure and one environment variable change:

```bash
npm run deploy -- -c publisher=sns
QUEUE_URL=$(output OrderEventsQueueUrl)
```

Run the same commands again. This time the queue gets the event JSON straight from SNS (raw message delivery is on).

## Clean up

Everything in the stack is set to be deleted with it, so this leaves nothing behind (the SNS topic's KMS key, if you deployed with SNS, is scheduled for deletion after 7 days):

```bash
npm run destroy
```

## Cost

The stack uses on-demand and pay-per-use services, so light experimentation should cost very little. The SNS option adds a customer managed KMS key, which is billed monthly until it's deleted (see [AWS KMS pricing](https://aws.amazon.com/kms/pricing/)). Remember to destroy the stack when you're finished.

## Trade-offs worth knowing

- **Save, then publish**: the use cases save the order and then publish the event. If the publish fails, the order is saved but no event goes out. That's fine for a demo. In production you'd reach for a transactional outbox or DynamoDB Streams.
- **Placing an order isn't idempotent**: a retried `POST /orders` creates a second order. An idempotency key would fix that, and it's left out to keep the code small.

## Licence

[MIT](LICENSE). Feel free to fork the repo and use it in your own projects 🚀.
