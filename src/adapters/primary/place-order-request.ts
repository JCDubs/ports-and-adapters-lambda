import type { PlaceOrderCommand } from '../../application/place-order';
import type { OrderLine } from '../../domain/order';
import { BadRequestError } from './http';

/**
 * Checks the shape of the request only. Business rules, such as quantities
 * being positive, belong to the domain.
 */
export const toPlaceOrderCommand = (body: unknown): PlaceOrderCommand => {
  if (!isRecord(body) || typeof body.customerId !== 'string' || !Array.isArray(body.lines)) {
    throw new BadRequestError('Send a customerId and a list of lines');
  }
  return { customerId: body.customerId, lines: body.lines.map(toOrderLine) };
};

const toOrderLine = (line: unknown): OrderLine => {
  if (!isRecord(line) || typeof line.sku !== 'string' || typeof line.quantity !== 'number') {
    throw new BadRequestError('Each line needs a sku and a quantity');
  }
  return { sku: line.sku, quantity: line.quantity };
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
