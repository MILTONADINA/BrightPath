import type { bff_ceremony_links } from '@prisma/client';
import { CeremonyLinkStore } from './ceremony-link.store';
import type { WebCeremonyLimits } from './ceremony-limits.config';
import {
  mockPrismaTransaction,
  prismaSqlDouble,
} from '../../common/testing/prisma-sql.spec-helper';

/**
 * INV-SEC-220: the staff issue path of the ceremony link store. It retires
 * every live link of the purpose, takes the caller's admission and audit hooks
 * inside the same advisory-locked transaction, and never consults the shared
 * anonymous issue count (an outsider's requests must not block staff).
 */
const LIMITS: WebCeremonyLimits = {
  recoveryLinkMs: 1800 * 1000,
  setupLinkMs: 259200 * 1000,
  issueLimit: 3,
  issueWindowMs: 3600 * 1000,
  claimAttempts: 3,
  verifyLimit: 3,
  verifyWindowMs: 900 * 1000,
};
const NOW = 1_700_000_000_000;

function row(over: Partial<bff_ceremony_links> = {}): bff_ceremony_links {
  return {
    id: 'new-link',
    user_id: 'u1',
    purpose: 'RECOVERY',
    origin: 'https://app.example',
    token_digest: 'digest',
    created_at: new Date(NOW),
    claim_lease_until: null,
    consumed_at: null,
    invalidated_at: null,
    expires_at: new Date(NOW + 60_000),
    claim_attempts: 0,
    claim_intent_id: null,
    completed_intent_id: null,
    ...over,
  };
}

function build() {
  const db = prismaSqlDouble();
  const links = {
    count: jest.spyOn(db.bff_ceremony_links, 'count').mockResolvedValue(9),
    updateMany: jest
      .spyOn(db.bff_ceremony_links, 'updateMany')
      .mockResolvedValue({ count: 2 }),
    create: jest
      .spyOn(db.bff_ceremony_links, 'create')
      .mockResolvedValue(row()),
  };
  mockPrismaTransaction(db, async (work) => work(db));
  const admit = jest.fn().mockResolvedValue(true);
  const record = jest.fn().mockResolvedValue(undefined);
  return {
    db,
    links,
    admit,
    record,
    hooks: { admit, record },
    store: new CeremonyLinkStore(db, LIMITS),
  };
}

describe('INV-SEC-220 CeremonyLinkStore.issueStaff', () => {
  it('locks, admits, retires every live link of the purpose, creates one digest-only row and records it, in that order', async () => {
    const t = build();
    const issued = await t.store.issueStaff(
      'u1',
      'PASSWORD_RECOVERY',
      'https://app.example',
      NOW,
      t.hooks,
    );
    expect(issued).toEqual({ token: expect.any(String), linkId: 'new-link' });
    const lock = jest.mocked(t.db.$executeRaw).mock;
    expect(lock.calls[0][0]).toMatchObject({
      values: ['ceremony-link:u1:RECOVERY'],
    });
    expect(t.links.updateMany).toHaveBeenCalledWith({
      where: {
        user_id: 'u1',
        purpose: 'RECOVERY',
        consumed_at: null,
        invalidated_at: null,
        expires_at: { gt: new Date(NOW) },
      },
      data: { invalidated_at: new Date(NOW) },
    });
    const order = [
      lock.invocationCallOrder[0],
      t.admit.mock.invocationCallOrder[0],
      t.links.updateMany.mock.invocationCallOrder[0],
      t.links.create.mock.invocationCallOrder[0],
      t.record.mock.invocationCallOrder[0],
    ];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    const stored = t.links.create.mock.calls[0][0].data;
    expect(stored.token_digest).not.toContain(issued?.token ?? 'x');
    expect(JSON.stringify(t.links.create.mock.calls)).not.toContain(
      issued?.token ?? 'x',
    );
    expect(t.record).toHaveBeenCalledWith(expect.anything(), 'new-link');
  });

  it('does not read the shared anonymous issue count', async () => {
    const t = build();
    await t.store.issueStaff(
      'u1',
      'PASSWORD_RECOVERY',
      'https://app.example',
      NOW,
      t.hooks,
    );
    expect(t.links.count).not.toHaveBeenCalled();
  });

  it('refuses without retiring, creating or recording when the caller does not admit', async () => {
    const t = build();
    t.admit.mockResolvedValue(false);
    await expect(
      t.store.issueStaff(
        'u1',
        'PASSWORD_RECOVERY',
        'https://app.example',
        NOW,
        t.hooks,
      ),
    ).resolves.toBeNull();
    expect(t.links.updateMany).not.toHaveBeenCalled();
    expect(t.links.create).not.toHaveBeenCalled();
    expect(t.record).not.toHaveBeenCalled();
  });

  it('answers the generic unavailable error when the transaction fails, never a token', async () => {
    const t = build();
    t.links.create.mockRejectedValue(new Error('db down'));
    await expect(
      t.store.issueStaff(
        'u1',
        'PASSWORD_RECOVERY',
        'https://app.example',
        NOW,
        t.hooks,
      ),
    ).rejects.toMatchObject({ response: expect.anything() });
    expect(t.record).not.toHaveBeenCalled();
  });
});
