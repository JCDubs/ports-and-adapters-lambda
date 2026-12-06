import type { IdGenerator } from '../../../ports/id-generator';

/** Hands out predictable ids: order-1, order-2 and so on. */
export class SequentialIdGenerator implements IdGenerator {
  private count = 0;

  constructor(private readonly prefix = 'order') {}

  next(): string {
    this.count += 1;
    return `${this.prefix}-${this.count}`;
  }
}
