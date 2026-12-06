import { FixedClock } from '../../src/adapters/secondary/in-memory/fixed-clock';
import { InMemoryOrderEventPublisher } from '../../src/adapters/secondary/in-memory/in-memory-order-event-publisher';
import { InMemoryOrderRepository } from '../../src/adapters/secondary/in-memory/in-memory-order-repository';
import { SequentialIdGenerator } from '../../src/adapters/secondary/in-memory/sequential-id-generator';
import { PlaceOrderUseCase } from '../../src/application/place-order';
import { InvalidOrderError } from '../../src/domain/errors';

describe('PlaceOrderUseCase', () => {
  const setUp = (): {
    orders: InMemoryOrderRepository;
    events: InMemoryOrderEventPublisher;
    placeOrder: PlaceOrderUseCase;
  } => {
    const orders = new InMemoryOrderRepository();
    const events = new InMemoryOrderEventPublisher();
    const clock = new FixedClock(new Date('2026-12-01T09:00:00.000Z'));
    const placeOrder = new PlaceOrderUseCase(orders, events, clock, new SequentialIdGenerator());
    return { orders, events, placeOrder };
  };

  it('saves the order and publishes OrderPlaced', async () => {
    const { orders, events, placeOrder } = setUp();

    const order = await placeOrder.execute({
      customerId: 'customer-1',
      lines: [{ sku: 'TEA-001', quantity: 2 }],
    });

    expect(order).toMatchObject({ id: 'order-1', status: 'PLACED', version: 1 });
    expect(await orders.get('order-1')).toEqual(order);
    expect(events.published).toEqual([
      expect.objectContaining({ type: 'OrderPlaced', orderId: 'order-1', version: 1 }),
    ]);
  });

  it('saves and publishes nothing when the order breaks a rule', async () => {
    const { orders, events, placeOrder } = setUp();

    await expect(placeOrder.execute({ customerId: 'customer-1', lines: [] })).rejects.toThrow(
      InvalidOrderError,
    );
    expect(await orders.get('order-1')).toBeUndefined();
    expect(events.published).toHaveLength(0);
  });
});
