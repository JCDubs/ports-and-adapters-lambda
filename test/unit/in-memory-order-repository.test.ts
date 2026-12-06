import { InMemoryOrderRepository } from '../../src/adapters/secondary/in-memory/in-memory-order-repository';
import { cancelOrder, placeOrder } from '../../src/domain/order';
import { OrderVersionConflictError } from '../../src/ports/order-repository';

describe('InMemoryOrderRepository', () => {
  const now = new Date('2026-12-01T09:00:00.000Z');
  const { order: placed } = placeOrder(
    'order-1',
    'customer-1',
    [{ sku: 'TEA-001', quantity: 1 }],
    now,
  );
  const { order: cancelled } = cancelOrder(placed, now);

  it('saves a new order and the next version of it', async () => {
    const orders = new InMemoryOrderRepository();

    await orders.save(placed);
    await orders.save(cancelled);

    expect(await orders.get('order-1')).toEqual(cancelled);
  });

  it('rejects a second write of the same version, like a concurrent update would', async () => {
    const orders = new InMemoryOrderRepository();
    await orders.save(placed);
    await orders.save(cancelled);

    await expect(orders.save(cancelled)).rejects.toThrow(OrderVersionConflictError);
  });

  it('rejects placing an order with an id that already exists', async () => {
    const orders = new InMemoryOrderRepository();
    await orders.save(placed);

    await expect(orders.save(placed)).rejects.toThrow(OrderVersionConflictError);
  });
});
