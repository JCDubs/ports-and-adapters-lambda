import { randomUUID } from 'node:crypto';
import type { IdGenerator } from '../../ports/id-generator';

export const uuidIdGenerator: IdGenerator = { next: () => randomUUID() };
