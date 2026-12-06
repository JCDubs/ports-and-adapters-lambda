import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { BadRequestError, readJsonBody, toErrorResponse } from '../../src/adapters/primary/http';
import { toPlaceOrderCommand } from '../../src/adapters/primary/place-order-request';
import { OrderNotFoundError } from '../../src/application/cancel-order';
import { InvalidOrderError, OrderNotCancellableError } from '../../src/domain/errors';
import { OrderVersionConflictError } from '../../src/ports/order-repository';

const withBody = (body: string, isBase64Encoded = false): APIGatewayProxyEventV2 =>
  ({ body, isBase64Encoded }) as APIGatewayProxyEventV2;

describe('readJsonBody', () => {
  it('parses a plain or base64-encoded JSON body', () => {
    const json = '{"customerId":"customer-1"}';

    expect(readJsonBody(withBody(json))).toEqual({ customerId: 'customer-1' });
    expect(readJsonBody(withBody(Buffer.from(json).toString('base64'), true))).toEqual({
      customerId: 'customer-1',
    });
  });

  it('rejects a body that is not JSON', () => {
    expect(() => readJsonBody(withBody('not json'))).toThrow(BadRequestError);
  });
});

describe('toPlaceOrderCommand', () => {
  it('maps a well-formed request to a command', () => {
    const body = { customerId: 'customer-1', lines: [{ sku: 'TEA-001', quantity: 2 }] };

    expect(toPlaceOrderCommand(body)).toEqual(body);
  });

  it.each([
    ['no body', null],
    ['no lines', { customerId: 'customer-1' }],
    ['a line without a quantity', { customerId: 'customer-1', lines: [{ sku: 'TEA-001' }] }],
  ])('rejects a request with %s', (_case, body) => {
    expect(() => toPlaceOrderCommand(body)).toThrow(BadRequestError);
  });
});

describe('toErrorResponse', () => {
  it.each([
    [new BadRequestError('bad'), 400],
    [new InvalidOrderError('invalid'), 400],
    [new OrderNotFoundError('order-404'), 404],
    [new OrderNotCancellableError('order-1', 'CANCELLED'), 409],
    [new OrderVersionConflictError('order-1', 2), 409],
  ])('maps %p to %i', (error, statusCode) => {
    expect(toErrorResponse(error)).toMatchObject({ statusCode });
  });

  it('rethrows anything unexpected so Lambda reports it', () => {
    expect(() => toErrorResponse(new Error('boom'))).toThrow('boom');
  });
});
