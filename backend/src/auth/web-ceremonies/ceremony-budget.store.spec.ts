import { CEREMONY_LIMITS } from './ceremony-catalogue';
import { CeremonyBudgetStore } from './ceremony-budget.store';

function build() {
  const f = {
    create: jest.fn().mockResolvedValue({ id: 'r1' }),
    count: jest.fn().mockResolvedValue(1),
    deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  return {
    f,
    store: new CeremonyBudgetStore({ bff_ceremony_failures: f } as never),
  };
}

describe('CeremonyBudgetStore', () => {
  it('reserves then counts the window including its own row', async () => {
    const t = build();
    await expect(t.store.reserve('u1', 'MFA_ENROLL', 10_000_000)).resolves.toBe(
      'r1',
    );
    expect(t.f.create).toHaveBeenCalledWith({
      data: {
        user_id: 'u1',
        purpose: 'MFA_ENROLL',
        status: 'RESERVED',
        occurred_at: new Date(10_000_000),
      },
      select: { id: true },
    });
    expect(t.f.count).toHaveBeenCalledWith({
      where: {
        user_id: 'u1',
        purpose: 'MFA_ENROLL',
        occurred_at: {
          gt: new Date(10_000_000 - CEREMONY_LIMITS.verifyWindowMs),
        },
      },
    });
  });

  it('allows exactly the limit and refuses one over, releasing the reservation', async () => {
    const t = build();
    t.f.count.mockResolvedValue(CEREMONY_LIMITS.verifyLimit);
    await expect(t.store.reserve('u1', 'MFA_ENROLL', 1)).resolves.toBe('r1');
    t.f.count.mockResolvedValue(CEREMONY_LIMITS.verifyLimit + 1);
    await expect(t.store.reserve('u1', 'MFA_ENROLL', 1)).rejects.toBeDefined();
    expect(t.f.deleteMany).toHaveBeenCalledWith({
      where: { id: 'r1', status: 'RESERVED' },
    });
  });

  it.each(['create', 'count'] as const)(
    'fails closed (never "no limit") when %s throws',
    async (op) => {
      const t = build();
      t.f[op].mockRejectedValue(new Error('db'));
      await expect(
        t.store.reserve('u1', 'MFA_ENROLL', 1),
      ).rejects.toBeDefined();
      expect(t.f.deleteMany).not.toHaveBeenCalled();
    },
  );

  it('release only deletes RESERVED rows and swallows errors', async () => {
    const t = build();
    await t.store.release('r1');
    expect(t.f.deleteMany).toHaveBeenCalledWith({
      where: { id: 'r1', status: 'RESERVED' },
    });
    t.f.deleteMany.mockRejectedValue(new Error('x'));
    await expect(t.store.release('r1')).resolves.toBeUndefined();
  });

  it('fail converts the reservation to a counted failure and swallows errors', async () => {
    const t = build();
    await t.store.fail('r1');
    expect(t.f.updateMany).toHaveBeenCalledWith({
      where: { id: 'r1' },
      data: { status: 'FAILED' },
    });
    t.f.updateMany.mockRejectedValue(new Error('x'));
    await expect(t.store.fail('r1')).resolves.toBeUndefined();
  });
});
