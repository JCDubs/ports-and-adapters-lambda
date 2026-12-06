import type { OrderStatus } from './order';

export class InvalidOrderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidOrderError';
  }
}

export class OrderNotCancellableError extends Error {
  constructor(orderId: string, status: OrderStatus) {
    super(`Order ${orderId} is ${status}, so it can't be cancelled`);
    this.name = 'OrderNotCancellableError';
  }
}
