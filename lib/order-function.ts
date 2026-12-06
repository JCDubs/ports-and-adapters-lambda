import { Duration, RemovalPolicy, Validations } from 'aws-cdk-lib';
import { Architecture, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import { Construct } from 'constructs';
import * as path from 'node:path';

export interface OrderFunctionProps {
  /** Handler file name in src/adapters/primary. */
  readonly handlerFile: string;
  readonly environment: Record<string, string>;
}

/** A Node.js Lambda function for one HTTP route, with its own log group. */
export class OrderFunction extends Construct {
  readonly function: NodejsFunction;

  constructor(scope: Construct, id: string, { handlerFile, environment }: OrderFunctionProps) {
    super(scope, id);
    this.function = new NodejsFunction(this, 'Function', {
      entry: path.join(__dirname, '../src/adapters/primary', handlerFile),
      runtime: Runtime.NODEJS_26_X,
      architecture: Architecture.ARM_64,
      memorySize: 256,
      timeout: Duration.seconds(10),
      environment,
      logGroup: new LogGroup(this, 'Logs', {
        retention: RetentionDays.ONE_WEEK,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      bundling: { minify: true, sourceMap: true },
    });

    Validations.of(this.function).acknowledge({
      id: 'AwsSolutions-IAM4[Policy::arn:<AWS::Partition>:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole]',
      reason: 'AWSLambdaBasicExecutionRole only grants CloudWatch Logs access.',
    });
  }
}
