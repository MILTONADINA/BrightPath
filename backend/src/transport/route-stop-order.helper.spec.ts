import { Prisma } from '@prisma/client';
import { createRouteStopWithNextOrder } from './route-stop-order.helper';

function p2002(target?: string[]): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
    meta: target ? { target } : undefined,
  });
}

const R = 'route-1';

describe('createRouteStopWithNextOrder', () => {
  it('appends at MAX(stop_order)+1', async () => {
    const aggregate = jest
      .fn()
      .mockResolvedValue({ _max: { stop_order: 2 } });
    const create = jest
      .fn()
      .mockImplementation((a) => Promise.resolve({ id: 's', ...a.data }));

    const row = (await createRouteStopWithNextOrder(
      { aggregate, create } as never,
      R,
      { route_id: R, tenant_id: 't', stop_name: 'A' } as never,
    )) as { stop_order: number };

    expect(row.stop_order).toBe(3);
  });

  it('retries with a recomputed order when a concurrent add collides (P2002)', async () => {
    // First read sees max=1 → order 2, which a concurrent add already took.
    // After the collision it MUST re-aggregate (now max=2) and take order 3.
    const aggregate = jest
      .fn()
      .mockResolvedValueOnce({ _max: { stop_order: 1 } })
      .mockResolvedValueOnce({ _max: { stop_order: 2 } });
    const orders: number[] = [];
    const create = jest
      .fn()
      .mockImplementationOnce((a) => {
        orders.push(a.data.stop_order);
        return Promise.reject(p2002(['route_id', 'stop_order']));
      })
      .mockImplementationOnce((a) => {
        orders.push(a.data.stop_order);
        return Promise.resolve({ id: 's', ...a.data });
      });

    const row = (await createRouteStopWithNextOrder(
      { aggregate, create } as never,
      R,
      { route_id: R, tenant_id: 't', stop_name: 'A' } as never,
    )) as { stop_order: number };

    expect(aggregate).toHaveBeenCalledTimes(2);
    expect(orders).toEqual([2, 3]); // recomputed, not re-used
    expect(row.stop_order).toBe(3);
  });

  it('does not retry a non-stop_order unique violation', async () => {
    const aggregate = jest
      .fn()
      .mockResolvedValue({ _max: { stop_order: 0 } });
    const create = jest.fn().mockRejectedValue(p2002(['id']));

    await expect(
      createRouteStopWithNextOrder(
        { aggregate, create } as never,
        R,
        { route_id: R, tenant_id: 't', stop_name: 'A' } as never,
      ),
    ).rejects.toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect(create).toHaveBeenCalledTimes(1);
  });
});
