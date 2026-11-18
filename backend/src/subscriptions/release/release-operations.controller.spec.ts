import 'reflect-metadata';
import { ReleaseOperationsController } from './release-operations.controller';

describe('ReleaseOperationsController', () => {
  const controller = new ReleaseOperationsController();

  it('lists the whole catalogue with defaults 25 / 0 and no cursor when it fits', () => {
    const page = controller.list({} as never);
    const total = controller.list({ limit: 100 } as never).data.length;
    expect(page.data).toHaveLength(Math.min(25, total));
    expect(page.next_cursor).toBe(total > 25 ? 25 : null);
    expect(page.profile_id).toEqual(expect.any(String));
    for (const row of page.data) {
      expect(row).toEqual(
        expect.objectContaining({
          catalogue_operation_id: expect.any(String),
          enabled: expect.any(Boolean),
          refusals: expect.any(Array),
        }),
      );
      expect(row.enabled).toBe(row.refusals.length === 0);
    }
  });

  it('pages with a numeric cursor while rows remain', () => {
    const first = controller.list({ limit: 5 } as never);
    expect(first.data).toHaveLength(5);
    expect(first.next_cursor).toBe(5);
  });

  it('honours limit/after and clamps limit to 100', () => {
    const a = controller.list({ limit: 2, after: 0 } as never);
    const b = controller.list({ limit: 2, after: 2 } as never);
    expect(a.data).toHaveLength(2);
    expect(b.data[0].catalogue_operation_id).not.toBe(
      a.data[0].catalogue_operation_id,
    );
    expect(b.next_cursor).toBe(4);
    expect(
      controller.list({ limit: 1000 } as never).data.length,
    ).toBeLessThanOrEqual(100);
    expect(controller.list({ limit: 0 } as never).data).toHaveLength(1);
  });

  it('ends with a null cursor past the last row', () => {
    const last = controller.list({ limit: 100, after: 100000 } as never);
    expect(last.data).toEqual([]);
    expect(last.next_cursor).toBeNull();
  });
});
