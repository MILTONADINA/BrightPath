import { CeremonyBudgetStore } from './ceremony-budget.store';
import type { WebCeremonyLimits } from './ceremony-limits.config';

/** Configured values for this suite (the store reads no constant, FR-013). */
const LIMITS: WebCeremonyLimits = {
  recoveryLinkMs: 1800 * 1000,
  setupLinkMs: 259200 * 1000,
  issueLimit: 3,
  issueWindowMs: 3600 * 1000,
  claimAttempts: 3,
  verifyLimit: 3,
  verifyWindowMs: 900 * 1000,
};

function build() {
  const f = {
    create: jest.fn().mockResolvedValue({ id: 'r1' }),
    count: jest.fn().mockResolvedValue(1),
    deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  return {
    f,
    store: new CeremonyBudgetStore(
      { bff_ceremony_failures: f } as never,
      LIMITS,
    ),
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
          gt: new Date(10_000_000 - LIMITS.verifyWindowMs),
        },
      },
    });
  });

  it('allows exactly the limit and refuses one over, releasing the reservation', async () => {
    const t = build();
    t.f.count.mockResolvedValue(LIMITS.verifyLimit);
    await expect(t.store.reserve('u1', 'MFA_ENROLL', 1)).resolves.toBe('r1');
    t.f.count.mockResolvedValue(LIMITS.verifyLimit + 1);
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
