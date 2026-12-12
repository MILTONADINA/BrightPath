import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { revokeIdentityInvitation } from './identity-invitation-revoke.helper';
import type { PrismaService } from '../prisma/prisma.service';

const ports = {
  withinInviterCeiling: ({
    capabilityCeilingRef,
  }: {
    capabilityCeilingRef: string;
  }) => Promise.resolve(capabilityCeilingRef === 'ceiling:teacher'),
};

/*
 * PREFLIGHT G4.3 (BP-INVITATION-REVOKE-001): the partial unique index
 * identity_invitations_revoke_intent_key (migration 20261128170000) is the
 * database arbiter. Its violation (Prisma P2002) on the compare-and-set is the
 * same reused-key refusal as the spent-intent lookup, and no audit row is
 * written; any other database error is not rewritten. The real-engine proof is
 * identity-invitation-revoke.g43-unique.pglite.repo-contract.test.ts.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const INVITATION = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ctx = {
  tenantId: TENANT,
  actorUserId: '55555555-5555-4555-8555-555555555555',
  scope: { tenantWide: true, organizationIds: [] },
  now: new Date('2026-11-27T09:00:00.000Z'),
};
const body = {
  intent_id: '99999999-9999-4999-8999-999999999999',
  expected_version: 3,
};

function prismaWhoseUpdateFails(error: unknown) {
  const audit = jest.fn();
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    identity_invitations: {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce({
          id: INVITATION,
          organization_id: 'org-1',
          capability_ceiling_ref: 'ceiling:teacher',
          state: 'pending',
          expires_at: new Date('2026-12-31T00:00:00.000Z'),
          version: 3,
          revoke_intent_id: null,
        })
        .mockResolvedValueOnce(null),
      updateMany: jest.fn().mockRejectedValue(error),
    },
    ...auditFactsTableFake(),
    audit_logs: { create: audit },
  };
  const prisma = {
    $transaction: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
  };
  return { prisma, audit };
}

describe('G4.3 revoke intent unique index violation', () => {
  it('maps P2002 on the compare-and-set to the reused-key refusal and audits nothing', async () => {
    const { prisma, audit } = prismaWhoseUpdateFails(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: Prisma.prismaVersion.client,
        meta: { target: 'identity_invitations_revoke_intent_key' },
      }),
    );
    await expect(
      revokeIdentityInvitation(
        prisma as PrismaService,
        ctx,
        INVITATION,
        body,
        ports,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    expect(audit).not.toHaveBeenCalled();
  });

  it('rethrows any other database error unchanged', async () => {
    const other = new Prisma.PrismaClientKnownRequestError('Timed out', {
      code: 'P2024',
      clientVersion: Prisma.prismaVersion.client,
    });
    const { prisma, audit } = prismaWhoseUpdateFails(other);
    await expect(
      revokeIdentityInvitation(
        prisma as PrismaService,
        ctx,
        INVITATION,
        body,
        ports,
      ),
    ).rejects.toBe(other);
    expect(audit).not.toHaveBeenCalled();
  });
});
