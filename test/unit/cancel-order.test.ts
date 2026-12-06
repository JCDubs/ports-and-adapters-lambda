import { FixedClock } from '../../src/adapters/secondary/in-memory/fixed-clock';
import { InMemoryOrderEventPublisher } from '../../src/adapters/secondary/in-memory/in-memory-order-event-publisher';
import { InMemoryOrderRepository } from '../../src/adapters/secondary/in-memory/in-memory-order-repository';
import { CancelOrderUseCase, OrderNotFoundError } from '../../src/application/cancel-order';
import { OrderNotCancellableError } from '../../src/domain/errors';
import { placeOrder } from '../../src/domain/order';

describe('CancelOrderUseCase', () => {
  const cancelledAt = new Date('2026-12-01T09:05:00.000Z');

  const setUp = async (): Promise<{
    events: InMemoryOrderEventPublisher;
    cancelOrder: CancelOrderUseCase;
  }> => {
    const orders = new InMemoryOrderRepository();
    const { order } = placeOrder(
      'order-1',
      'customer-1',
      [{ sku: 'TEA-001', quantity: 2 }],
      new Date('2026-12-01T09:00:00.000Z'),
    );
    await orders.save(order);
    const events = new InMemoryOrderEventPublisher();
    const cancelOrder = new CancelOrderUseCase(orders, events, new FixedClock(cancelledAt));
    return { events, cancelOrder };
  };

  it('cancels a placed order and publishes OrderCancelled', async () => {
    const { events, cancelOrder } = await setUp();

    const order = await cancelOrder.execute('order-1');

    expect(order).toMatchObject({
      status: 'CANCELLED',
      version: 2,
      updatedAt: cancelledAt.toISOString(),
    });
    expect(events.published).toEqual([
      expect.objectContaining({ type: 'OrderCancelled', orderId: 'order-1', version: 2 }),
    ]);
  });

  it('only lets an order be cancelled once', async () => {
    const { events, cancelOrder } = await setUp();
    await cancelOrder.execute('order-1');

    await expect(cancelOrder.execute('order-1')).rejects.toThrow(OrderNotCancellableError);
    expect(events.published).toHaveLength(1);
  });

  it('reports an order that does not exist', async () => {
    const { events, cancelOrder } = await setUp();

    await expect(cancelOrder.execute('order-404')).rejects.toThrow(OrderNotFoundError);
    expect(events.published).toHaveLength(0);
  });
});
