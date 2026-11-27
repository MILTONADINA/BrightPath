/**
 * Feature 36 FR-005 (BP-REVOCATION-001) runtime wiring: every revocation
 * records its custody decision in the same audit row as the generation bump
 * (default lock + quarantine, never purge), and the exceptional export/purge
 * paths for a revoked principal pass only through authorizeCustodyAction with
 * deny-all grants by default.
 *
 * Failing mutation: in authority-generation-bump.helper.ts remove the
 * `custody: revocationCustodyAuditFact(...)` spread from bumpAndAudit; the
 * first case fails. In revocation-custody.service.ts replace the body of
 * authorizeAction with `return this.decide(subject);`; the deny cases fail.
 */
import { ErrorCode } from '../common/errors/error-codes';
import {
  bumpPrincipalAuthority,
  bumpTenantAuthority,
} from './authority-generation-bump.helper';
import {
  type CustodyPolicyRow,
  DenyAllCustodyExceptionGrants,
  NoCustodyPolicy,
} from './revocation-custody.policy';
import { RevocationCustodyService } from './revocation-custody.service';
import { ADMIN_A, PRINCIPAL_A1, TENANT_A } from './testing/two-tenant.fixture';

const codeOf = (p: Promise<unknown>) =>
  p.then(
    () => 'ok',
    (e: { code?: string }) => e.code,
  );

function bumpTx() {
  const audits: Array<{ data: { changes: Record<string, unknown> } }> = [];
  return {
    audits,
    tx: {
      $queryRaw: jest.fn().mockResolvedValue([{ generation: BigInt(1) }]),
      audit_logs: {
        create: jest.fn(
          async (args: { data: { changes: Record<string, unknown> } }) =>
            audits.push(args),
        ),
      },
    },
  };
}

function service(
  opts: {
    revoked?: boolean;
    policy?: CustodyPolicyRow | null;
    grant?: boolean;
  } = {},
) {
  const findFirst = jest
    .fn()
    .mockResolvedValue(
      opts.revoked === false ? null : { generation: BigInt(2) },
    );
  const prisma = { authority_generations: { findFirst } };
  const policies = opts.policy
    ? { policyFor: jest.fn(async () => opts.policy ?? null) }
    : new NoCustodyPolicy();
  const grants = opts.grant
    ? { isGranted: jest.fn(async () => true) }
    : new DenyAllCustodyExceptionGrants();
  return {
    svc: new RevocationCustodyService(prisma as never, policies, grants),
    findFirst,
  };
}

const subject = {
  tenantId: TENANT_A,
  revokedPrincipalId: PRINCIPAL_A1,
  dataClass: 'attendance_marks',
  hasUnsyncedIntent: true,
};

describe('FR-005 revocation custody wiring', () => {
  it('a principal revocation records lock + quarantine, never purge, in the bump audit row', async () => {
    const { tx, audits } = bumpTx();
    await bumpPrincipalAuthority(tx as never, {
      tenantId: TENANT_A,
      principalId: PRINCIPAL_A1,
      reason: 'ROLE',
      actorUserId: ADMIN_A,
    });
    expect(audits[0].data.changes.custody).toEqual({
      data_class: '*',
      cached_data: 'lock',
      unsynced_intent: 'quarantine',
      policy_ref: null,
    });
  });

  it('a tenant-wide bump carries no per-principal custody fact', async () => {
    const { tx, audits } = bumpTx();
    await bumpTenantAuthority(tx as never, {
      tenantId: TENANT_A,
      reason: 'TENANT_RESTRICTION',
      actorUserId: null,
    });
    expect(audits[0].data.changes.custody).toBeUndefined();
  });

  it('without an approved policy the decision is lock + quarantine', async () => {
    const { svc } = service();
    await expect(svc.decide(subject)).resolves.toEqual({
      cachedData: 'lock',
      unsyncedIntent: 'quarantine',
      policyRef: null,
    });
  });

  it('a policy source failure falls back to the default, never to permission', async () => {
    const { svc } = service();
    const failing = new RevocationCustodyService(
      { authority_generations: { findFirst: jest.fn() } } as never,
      {
        policyFor: jest.fn(async () => {
          throw new Error('down');
        }),
      },
      new DenyAllCustodyExceptionGrants(),
    );
    await expect(failing.decide(subject)).resolves.toMatchObject({
      cachedData: 'lock',
    });
    expect(svc).toBeDefined();
  });

  it('purge is refused without an approved in-force policy row', async () => {
    const { svc } = service({ grant: true });
    expect(
      await codeOf(
        svc.authorizeAction(
          subject,
          { action: 'purge', target: 'cached_data' },
          { userId: ADMIN_A, tenantId: TENANT_A },
        ),
      ),
    ).toBe(ErrorCode.REVOCATION_CUSTODY_PATH_DENIED);
  });

  const approved: CustodyPolicyRow = {
    policy_ref: 'LB-08#attendance_marks@1',
    version: 1,
    data_class: 'attendance_marks',
    cached_data_action: 'purge',
    unsynced_intent_action: 'export',
    approved_ref: 'COUNSEL-APPROVAL',
    valid_from: new Date('2020-01-01T00:00:00Z'),
    valid_to: null,
  };

  it('even under an approved policy, deny-all grants refuse export/purge', async () => {
    const { svc } = service({ policy: approved });
    expect(
      await codeOf(
        svc.authorizeAction(
          subject,
          { action: 'purge', target: 'cached_data' },
          { userId: ADMIN_A, tenantId: TENANT_A },
        ),
      ),
    ).toBe(ErrorCode.REVOCATION_CUSTODY_PATH_DENIED);
  });

  it('the revoked principal can never use the exceptional path', async () => {
    const { svc } = service({ policy: approved, grant: true });
    expect(
      await codeOf(
        svc.authorizeAction(
          subject,
          { action: 'export', target: 'unsynced_intent' },
          { userId: PRINCIPAL_A1, tenantId: TENANT_A },
        ),
      ),
    ).toBe(ErrorCode.REVOCATION_CUSTODY_PATH_DENIED);
  });

  it('a principal with no committed revocation is not a custody subject', async () => {
    const { svc, findFirst } = service({
      revoked: false,
      policy: approved,
      grant: true,
    });
    expect(
      await codeOf(
        svc.authorizeAction(
          subject,
          { action: 'lock', target: 'cached_data' },
          null,
        ),
      ),
    ).toBe(ErrorCode.REVOCATION_CUSTODY_PATH_DENIED);
    expect(findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT_A,
      subject_kind: 'principal',
    });
  });
});
