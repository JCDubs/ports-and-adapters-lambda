import type { Clock } from '../../../ports/clock';

/** A clock that only moves when you tell it to. */
export class FixedClock implements Clock {
  constructor(private current: Date) {}

  now(): Date {
    return this.current;
  }

  set(time: Date): void {
    this.current = time;
  }
}
