import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import { ForbiddenException } from '@nestjs/common';
import {
  contactChangeRequestDigest,
  digestContact,
  hashContactCode,
} from './identity-contact-change-crypto.helper';
import { startContactChange } from './identity-contact-change-start.helper';
import {
  cancelOwnContactChange,
  currentOwnContactChange,
} from './identity-contact-change-state.helper';
import {
  recordOperatorEvidence,
  confirmOperatorEvidence,
} from './identity-contact-change-operator.helper';
import {
  proveOldChannel,
  proveNewChannel,
} from './identity-contact-change-proof.helper';
import { completeContactChange } from './identity-contact-change-complete.helper';

const ENV = {
  ENCRYPTION_KEY: 'test-only-key',
  BFF_INVITATION_EXPIRY_SECONDS: '3600',
  BFF_SETUP_LINK_SECONDS: '3600',
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '3',
  BFF_VERIFICATION_WINDOW_SECONDS: '900',
};

const NOW = new Date('2024-06-01T00:00:00.000Z');
const ctx = {
  tenantId: 'tenant-1',
  principalId: 'user-1',
  sessionId: 'sess-1',
  now: NOW,
};

function row(over: Record<string, unknown> = {}) {
  return {
    id: 'chg-1',
    tenant_id: 'tenant-1',
    principal_id: 'user-1',
    channel: 'email',
    state: 'open',
    old_proof_method: 'code',
    operator_id: null,
    new_contact_digest: 'digest',
    request_digest: 'req',
    old_code_hash: null,
    new_code_hash: null,
    old_code_attempts: 0,
    new_code_attempts: 0,
    expires_at: new Date('2024-06-02T00:00:00.000Z'),
    version: 1,
    ...over,
  };
}

function prisma() {
  const changes = {
    findFirst: jest.fn().mockResolvedValue(null),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    updateManyAndReturn: jest
      .fn()
      .mockResolvedValue([{ old_code_attempts: 1, new_code_attempts: 1 }]),
    create: jest.fn(),
  };
  const tx = {
    identity_contact_changes: changes,
    identity_contact_change_code_issues: {
      create: jest.fn().mockResolvedValue({}),
    },
    ...auditFactsTableFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    user_sessions: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    // ADR-012 F18: the native custody row for an ended native-bound session.
    $executeRaw: jest.fn().mockResolvedValue(0),
  };
  const db = {
    identity_contact_changes: changes,
    identity_contact_change_code_issues: {
      count: jest.fn().mockResolvedValue(0),
      create: tx.identity_contact_change_code_issues.create,
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
    ...auditFactsTableFake(),
    audit_logs: tx.audit_logs,
    user_sessions: tx.user_sessions,
  };
  return { db, tx };
}

const ports = () => ({
  sendNewChannelCode: jest.fn().mockResolvedValue('sent'),
  sendOldChannelCode: jest.fn().mockResolvedValue('sent'),
  secondAdministratorAvailable: jest.fn().mockResolvedValue(true),
  applyContact: jest.fn().mockResolvedValue('applied'),
  revokeOtherSessions: jest.fn().mockResolvedValue('revoked'),
  sendOldChannelNotice: jest.fn().mockResolvedValue(undefined),
});

beforeAll(() => {
  Object.assign(process.env, ENV);
});

describe('contact change start races', () => {
  it('answers the winning row, a digest clash, or an open clash after a unique violation', async () => {
    const dup = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: '0',
    });
    const body = {
      intent_id: 'idem-test-1',
      channel: 'email' as const,
      new_contact: 'a@b.test',
      old_channel_lost: true,
    };
    const digest = contactChangeRequestDigest('user-1', {
      channel: 'email',
      new_contact_digest: digestContact('email', 'a@b.test'),
      old_channel_lost: true,
    });
    const same = row({ request_digest: digest });
    const { db } = prisma();
    db.identity_contact_changes.create.mockRejectedValue(dup);
    db.identity_contact_changes.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(same);
    const view = await startContactChange(
      { prisma: db as never, ports: ports() as never },
      ctx,
      body,
    );
    expect(view.id).toBe('chg-1');

    const clash = prisma();
    clash.db.identity_contact_changes.create.mockRejectedValue(dup);
    clash.db.identity_contact_changes.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row({ request_digest: 'other' }));
    await expect(
      startContactChange(
        { prisma: clash.db as never, ports: ports() as never },
        ctx,
        body as never,
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });

    const open = prisma();
    open.db.identity_contact_changes.create.mockRejectedValue(dup);
    open.db.identity_contact_changes.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    await expect(
      startContactChange(
        { prisma: open.db as never, ports: ports() as never },
        ctx,
        body as never,
      ),
    ).rejects.toBeDefined();
  });

  it('refuses to start while another open change is still live', async () => {
    const { db } = prisma();
    db.identity_contact_changes.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row());
    const body = {
      intent_id: 'idem-test-1',
      channel: 'email' as const,
      new_contact: 'a@b.test',
      old_channel_lost: true,
    };
    await expect(
      startContactChange(
        { prisma: db as never, ports: ports() as never },
        ctx,
        body,
      ),
    ).rejects.toBeDefined();
  });

  it('routes a failing old channel to operator assistance and ignores an already-expired open row', async () => {
    const created = row();
    const { db } = prisma();
    db.identity_contact_changes.create.mockResolvedValue(created);
    const p = ports();
    p.sendOldChannelCode.mockResolvedValue('failed');
    const body = {
      intent_id: 'idem-test-1',
      channel: 'email',
      new_contact: 'a@b.test',
      old_channel_lost: false,
    };
    const view = await startContactChange(
      { prisma: db as never, ports: p as never },
      ctx,
      body as never,
    );
    expect(view.state).toBe('open');
    expect(db.identity_contact_changes.updateMany).toHaveBeenCalled();

    const expired = prisma();
    expired.db.identity_contact_changes.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(
        row({ expires_at: new Date('2020-01-01T00:00:00.000Z') }),
      );
    expired.db.identity_contact_changes.create.mockResolvedValue(created);
    await expect(
      startContactChange(
        { prisma: expired.db as never, ports: ports() as never },
        ctx,
        body as never,
      ),
    ).resolves.toMatchObject({ id: 'chg-1' });
  });
});

describe('contact change state and operator edges', () => {
  it('keeps the row when the expiry compare-and-set loses and returns a still-open current change', async () => {
    const { db } = prisma();
    db.identity_contact_changes.updateMany.mockResolvedValue({ count: 0 });
    db.identity_contact_changes.findFirst.mockResolvedValue(
      row({ expires_at: new Date('2020-01-01T00:00:00.000Z') }),
    );
    await expect(
      currentOwnContactChange(db as never, ctx, NOW),
    ).resolves.toMatchObject({ state: 'open' });
  });

  it('returns a cancelled row and drops an expired current change', async () => {
    const { db } = prisma();
    db.identity_contact_changes.findFirst.mockResolvedValue(
      row({ state: 'cancelled' }),
    );
    await expect(
      cancelOwnContactChange(db as never, ctx, 'chg-1', NOW),
    ).resolves.toMatchObject({ state: 'cancelled' });

    db.identity_contact_changes.findFirst.mockResolvedValue(null);
    await expect(
      currentOwnContactChange(db as never, ctx, NOW),
    ).resolves.toBeNull();

    db.identity_contact_changes.findFirst.mockResolvedValue(
      row({ state: 'open', expires_at: new Date('2020-01-01T00:00:00.000Z') }),
    );
    await expect(
      currentOwnContactChange(db as never, ctx, NOW),
    ).resolves.toBeNull();
    expect(db.identity_contact_changes.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          principal_id: 'user-1',
        }),
      }),
    );
  });

  it('refuses operator evidence in the wrong state and replays the same operator', async () => {
    const { db } = prisma();
    const deps = { prisma: db, ports: ports() };
    db.identity_contact_changes.findFirst.mockResolvedValue(
      row({ state: 'old_proven' }),
    );
    const op = { tenantId: 'tenant-1', operatorId: 'op-1', now: NOW };
    await expect(
      recordOperatorEvidence(deps as never, op, 'chg-1', {
        callback_ref: 'cb',
      } as never),
    ).rejects.toBeDefined();

    db.identity_contact_changes.findFirst.mockResolvedValue(
      row({ old_proof_method: 'operator_assisted', operator_id: 'op-1' }),
    );
    await expect(
      recordOperatorEvidence(deps as never, op, 'chg-1', {
        callback_ref: 'cb',
      } as never),
    ).resolves.toMatchObject({
      id: 'chg-1',
    });

    db.identity_contact_changes.findFirst.mockResolvedValue(
      row({ old_proof_method: 'operator_assisted', operator_id: 'op-2' }),
    );
    await expect(
      recordOperatorEvidence(deps as never, op, 'chg-1', {
        callback_ref: 'cb',
      } as never),
    ).rejects.toBeDefined();

    db.identity_contact_changes.findFirst.mockResolvedValue(
      row({ state: 'old_proven' }),
    );
    await expect(
      confirmOperatorEvidence(deps as never, op, 'chg-1'),
    ).resolves.toMatchObject({ state: 'old_proven' });

    db.identity_contact_changes.findFirst.mockResolvedValue(
      row({ old_proof_method: 'code' }),
    );
    await expect(
      confirmOperatorEvidence(deps as never, op, 'chg-1'),
    ).rejects.toBeDefined();

    db.identity_contact_changes.findFirst.mockResolvedValue(
      row({ old_proof_method: 'operator_assisted', operator_id: 'op-1' }),
    );
    await expect(
      confirmOperatorEvidence(deps as never, op, 'chg-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('contact change proof and completion', () => {
  it('returns a change that is already past old proof and reloads when the cas loses', async () => {
    const { db } = prisma();
    db.identity_contact_changes.findFirst.mockResolvedValue(
      row({ state: 'old_proven' }),
    );
    const deps = { prisma: db, ports: ports() };
    await expect(
      proveOldChannel(deps as never, ctx, 'chg-1', { code: '123456' } as never),
    ).resolves.toMatchObject({
      state: 'old_proven',
    });

    db.identity_contact_changes.updateMany.mockResolvedValue({ count: 0 });
    db.identity_contact_changes.findFirst.mockResolvedValue(
      row({ old_code_hash: hashContactCode('chg-1', 'old', '123456') }),
    );
    await expect(
      proveOldChannel(deps as never, ctx, 'chg-1', { code: '123456' } as never),
    ).resolves.toMatchObject({
      id: 'chg-1',
    });
  });

  it('cancels a spent code and refuses a contact that is not the one proven', async () => {
    const { db } = prisma();
    db.identity_contact_changes.findFirst.mockResolvedValue(
      row({ old_code_attempts: 3 }),
    );
    const deps = { prisma: db, ports: ports() };
    await expect(
      proveOldChannel(deps as never, ctx, 'chg-1', { code: '123456' } as never),
    ).rejects.toBeDefined();

    db.identity_contact_changes.findFirst.mockResolvedValue(
      row({ state: 'new_proven', new_contact_digest: 'not-the-digest' }),
    );
    await expect(
      proveNewChannel(deps as never, ctx, 'chg-1', {
        code: '123456',
        new_contact: 'a@b.test',
      } as never),
    ).rejects.toBeDefined();
  });

  it('records operator evidence when a second administrator is required', async () => {
    const { db } = prisma();
    db.identity_contact_changes.findFirst.mockResolvedValue(
      row({ old_proof_method: 'operator_assisted' }),
    );
    const p = ports();
    p.secondAdministratorAvailable.mockResolvedValue(true);
    const op = { tenantId: 'tenant-1', operatorId: 'op-1', now: NOW };
    await expect(
      recordOperatorEvidence({ prisma: db, ports: p } as never, op, 'chg-1', {
        callback_ref: 'cb-1',
      } as never),
    ).resolves.toMatchObject({ awaiting_second_administrator: true });
  });

  it('returns a settled new-channel proof and refuses a failed or unrevoked completion', async () => {
    const { db } = prisma();
    db.identity_contact_changes.updateMany.mockResolvedValue({ count: 0 });
    db.identity_contact_changes.findFirst
      .mockResolvedValueOnce(
        row({
          state: 'old_proven',
          new_contact_digest: digestContact('email', 'a@b.test'),
          new_code_hash: hashContactCode('chg-1', 'new', '123456'),
        }),
      )
      .mockResolvedValueOnce(row({ state: 'completed' }));
    const deps = { prisma: db, ports: ports() };
    await expect(
      proveNewChannel(deps as never, ctx, 'chg-1', {
        code: '123456',
        new_contact: 'a@b.test',
      } as never),
    ).resolves.toMatchObject({ state: 'completed' });

    const failed = ports();
    failed.applyContact.mockResolvedValue('failed');
    await expect(
      completeContactChange(
        { prisma: db as never, ports: failed as never },
        ctx,
        row({ state: 'new_proven' }) as never,
        'a@b.test',
      ),
    ).rejects.toBeDefined();
    failed.applyContact.mockResolvedValue('applied');
    failed.revokeOtherSessions.mockResolvedValue('failed');
    await expect(
      completeContactChange(
        { prisma: db as never, ports: failed as never },
        ctx,
        row({ state: 'new_proven' }) as never,
        'a@b.test',
      ),
    ).rejects.toBeDefined();
  });

  it('answers a lost completion race and still completes when the old-channel notice fails', async () => {
    const { db } = prisma();
    db.identity_contact_changes.updateMany.mockResolvedValueOnce({ count: 0 });
    db.identity_contact_changes.findFirst.mockResolvedValue(
      row({ state: 'completed' }),
    );
    const p = ports();
    await expect(
      completeContactChange(
        { prisma: db as never, ports: p as never },
        ctx,
        row({ state: 'new_proven' }) as never,
        'a@b.test',
      ),
    ).resolves.toMatchObject({ state: 'completed' });

    db.identity_contact_changes.updateMany.mockResolvedValue({ count: 1 });
    p.sendOldChannelNotice.mockRejectedValue(new Error('smtp'));
    await expect(
      completeContactChange(
        { prisma: db as never, ports: p as never },
        ctx,
        row({ state: 'new_proven' }) as never,
        'a@b.test',
      ),
    ).resolves.toMatchObject({ state: 'completed' });
    expect(db.user_sessions.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          user_id: 'user-1',
        }),
      }),
    );
  });
});
