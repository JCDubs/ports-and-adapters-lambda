import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { OrderNotFoundError } from '../../application/cancel-order';
import { InvalidOrderError, OrderNotCancellableError } from '../../domain/errors';
import { OrderVersionConflictError } from '../../ports/order-repository';

export type HttpResponse = APIGatewayProxyStructuredResultV2;

export class BadRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BadRequestError';
  }
}

export const json = (statusCode: number, body: unknown): HttpResponse => ({
  statusCode,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

export const readJsonBody = (event: APIGatewayProxyEventV2): unknown => {
  const raw = event.isBase64Encoded
    ? Buffer.from(event.body ?? '', 'base64').toString('utf8')
    : (event.body ?? '');
  try {
    return JSON.parse(raw);
  } catch {
    throw new BadRequestError('The request body must be JSON');
  }
};

/** Maps known errors to HTTP responses. Anything else is a bug, so let it fail loudly. */
export const toErrorResponse = (error: unknown): HttpResponse => {
  if (error instanceof BadRequestError || error instanceof InvalidOrderError) {
    return json(400, { message: error.message });
  }
  if (error instanceof OrderNotFoundError) {
    return json(404, { message: error.message });
  }
  if (error instanceof OrderNotCancellableError || error instanceof OrderVersionConflictError) {
    return json(409, { message: error.message });
  }
  throw error;
};
