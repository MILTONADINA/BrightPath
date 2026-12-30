import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ForbiddenException } from '@nestjs/common';
import {
  confirmOperatorEvidence,
  recordOperatorEvidence,
} from './identity-contact-change-operator.helper';

const NOW = new Date('2026-11-01T00:00:00.000Z');
const op = { tenantId: 'tenant-1', operatorId: 'op-1', now: NOW };

const row = (over: Record<string, unknown> = {}) => ({
  id: 'chg-1',
  tenant_id: 'tenant-1',
  principal_id: 'user-1',
  channel: 'email',
  new_contact_digest: 'nd',
  request_digest: 'rd',
  old_proof_method: 'operator_assisted',
  old_code_hash: null,
  old_code_attempts: 0,
  new_code_hash: null,
  new_code_attempts: 0,
  operator_id: null,
  state: 'open',
  expires_at: new Date('2026-12-01T00:00:00.000Z'),
  version: 3,
  ...over,
});

function build(found: unknown, casCount = 1, second = true) {
  const db = {
    identity_contact_changes: {
      findFirst: jest.fn().mockResolvedValue(found),
      updateMany: jest.fn().mockResolvedValue({ count: casCount }),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(),
  };
  db.$transaction.mockImplementation(async (fn: (tx: typeof db) => unknown) =>
    fn(db),
  );
  const ports = {
    secondAdministratorAvailable: jest.fn().mockResolvedValue(second),
  };
  return { db, deps: { prisma: db, ports } as never, ports };
}

describe('operator evidence for a lost old channel', () => {
  it('answers the generic refusal for an unknown change and reads under the tenant predicate', async () => {
    const h = build(null);
    await expect(
      recordOperatorEvidence(h.deps, op, 'chg-1', {
        callback_ref: 'cb-1',
      } as never),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: expect.any(String) }),
    });
    expect(h.db.identity_contact_changes.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'chg-1', tenant_id: 'tenant-1' },
      }),
    );
    expect(h.db.$transaction).not.toHaveBeenCalled();
    const h2 = build(null);
    await expect(
      confirmOperatorEvidence(h2.deps, op, 'chg-1'),
    ).rejects.toBeDefined();
  });

  it('refuses the principal acting as the operator', async () => {
    const h = build(row({ principal_id: 'op-1' }));
    await expect(
      recordOperatorEvidence(h.deps, op, 'chg-1', {
        callback_ref: 'cb-1',
      } as never),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('records evidence and waits for a second administrator when one exists, with an audit row', async () => {
    const h = build(row());
    const view = await recordOperatorEvidence(h.deps, op, 'chg-1', {
      callback_ref: 'cb-1',
    } as never);
    expect(view).toMatchObject({
      state: 'open',
      awaiting_second_administrator: true,
      version: 4,
    });
    expect(h.db.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'identity.contact.old_channel_evidence',
      user_id: 'op-1',
      changes: { version: 4, second_admin_required: true },
    });
  });

  it('proves the old leg by evidence alone when no second administrator exists', async () => {
    const h = build(row(), 1, false);
    const view = await recordOperatorEvidence(h.deps, op, 'chg-1', {
      callback_ref: 'cb-1',
    } as never);
    expect(view.state).toBe('old_proven');
    const data = h.db.identity_contact_changes.updateMany.mock.calls[0][0].data;
    expect(data).toMatchObject({
      second_admin_absent: true,
      state: 'old_proven',
      operator_callback_ref: 'cb-1',
    });
    expect(data.proof_old_ref).toMatch(/^operator:/);
  });

  it('refuses when the guarded state change loses the race, writing no audit', async () => {
    const h = build(row(), 0);
    await expect(
      recordOperatorEvidence(h.deps, op, 'chg-1', {
        callback_ref: 'cb-1',
      } as never),
    ).rejects.toBeDefined();
    expect(h.db.audit_logs.create).not.toHaveBeenCalled();
  });

  it('a different administrator confirms and the old leg is proven', async () => {
    const h = build(row({ operator_id: 'op-2' }));
    const view = await confirmOperatorEvidence(h.deps, op, 'chg-1');
    expect(view.state).toBe('old_proven');
    expect(
      h.db.identity_contact_changes.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      second_admin_id: 'op-1',
      second_admin_absent: false,
    });
    expect(h.db.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'identity.contact.old_channel_confirmed',
    );
  });

  it('refuses a confirmation whose guarded state change loses the race', async () => {
    const h = build(row({ operator_id: 'op-2' }), 0);
    await expect(
      confirmOperatorEvidence(h.deps, op, 'chg-1'),
    ).rejects.toBeDefined();
    expect(h.db.audit_logs.create).not.toHaveBeenCalled();
  });
});
