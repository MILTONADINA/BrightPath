/** AC4: a grant revoked while an append is in flight cannot complete it. */
import type { Prisma } from '@prisma/client';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { ApproverGrantsLifecycle } from '../approver-grants/approver-grants-lifecycle.helper';
import { approverOperation } from '../approver-grants/approver-families';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import {
  world,
  actor as issuer,
  TENANT,
  SCHOOL,
  PERSON,
  ADMIN,
} from '../approver-grants/approver-grants.spec-helper';
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { LmsAccessPolicyService } from './access-grants/access-policy.service';
import { LmsAccommodationGrantService } from './access-grants/accommodation-grant.service';
import { LmsGuardianGrantService } from './access-grants/guardian-grant.service';
import { LmsEvidenceWriter } from './evidence/lms-evidence-write.helper';
import { LmsGovernanceStore } from './governance/lms-governance-store.service';
import { LmsGovernanceService } from './governance/lms-governance.service';
import { fixture } from './governance/lms-governance.spec-helper';
import {
  LmsLifecycleApprovers,
  LmsLifecycleEvidenceAuthority,
} from './lms-lifecycle-approvers';
import { memoryTable } from './lms-lifecycle.spec-helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

/** The grant is live at the pre-check and revoked just before the append transaction. */
function race(family: string, revokeInFlight: boolean) {
  const w = world();
  // No end date: the pre-check runs on the real clock.
  const grant = w.nominated({
    operations: [approverOperation(family)],
    effective_to: null,
  });
  const tables = {
    schools: memoryTable([{ tenant_id: TENANT, organization_id: SCHOOL }]),
    lms_governance_versions: memoryTable(),
    lms_governance_resource_entries: memoryTable(),
    lms_access_policy_versions: memoryTable(),
    lms_guardian_grant_decisions: memoryTable(),
    lms_accommodation_decisions: memoryTable(),
    // The requester's draft is on file; these sentinels are about the grant.
    lms_access_decision_drafts: {
      findFirst: () => Promise.resolve({ id: 'd' }),
    },
    students: memoryTable(),
  };
  Object.assign(w.db, tables);
  const state = { isolation: 'ReadCommitted' };
  const prisma = asPrisma({
    ...w.db,
    $transaction: async (
      work: (tx: Prisma.TransactionClient) => Promise<unknown>,
      options?: { isolationLevel?: string },
    ) => {
      state.isolation = options?.isolationLevel ?? 'ReadCommitted';
      if (revokeInFlight)
        await new ApproverGrantsLifecycle(w.prisma).revoke(issuer(ADMIN), {
          organizationId: SCHOOL,
          family,
          grantId: String(grant.id),
          intentId: '00000000-0000-4000-8000-000000000009',
          reason: 'Appointment ended',
        });
      return w.db.$transaction(work);
    },
  });
  const named = new NamedApproverService(prisma, {
    user: { tenant_id: TENANT },
  });
  /**
   * Another session commits a revocation while the append waits on the school
   * lock. PostgreSQL fixes a Repeatable Read or Serializable snapshot at the
   * first statement, before that wait, so such a transaction cannot see it.
   */
  const revokeDuringLockWait = (revokedAt: Date) => {
    w.db.$executeRaw.mockImplementation((...args: unknown[]) => {
      const sql = args[0] as { values?: unknown[] } | undefined;
      if (
        String(sql?.values?.[0]).startsWith('access-role-grants:') &&
        state.isolation === 'ReadCommitted' &&
        w.db.access_grant_revocations.rows.length === 0
      )
        w.db.access_grant_revocations.rows.push({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          grant_id: grant.id,
          revoked_at: revokedAt,
        });
      return Promise.resolve(1);
    });
  };
  return { w, prisma, named, tables, state, revokeDuringLockWait };
}

const governance = (revoke: boolean) => {
  const r = race('lms.external_resources', revoke);
  const f = fixture('lms_external_resource_registry');
  const person = {
    tenantId: TENANT,
    schoolId: SCHOOL,
    personId: PERSON,
    scope: { tenantWide: false, organizationIds: [SCHOOL] },
  };
  f.sources.load.mockResolvedValue({
    ...f.source,
    tenantId: TENANT,
    schoolId: SCHOOL,
  });
  const service = new LmsGovernanceService(
    new LmsGovernanceStore(r.prisma),
    f.admission,
    f.sources,
    new LmsLifecycleApprovers(r.named),
    f.storage,
  );
  return {
    ...r,
    run: () =>
      service.publish(person, f.command, new Date(f.source.effectiveFrom)),
    appended: r.tables.lms_governance_versions,
  };
};

const access = (revoke: boolean) => {
  const r = race('lms.guardian_access', revoke);
  const service = new LmsAccessPolicyService(
    r.prisma,
    new LmsLifecycleApprovers(r.named),
    { isAdmitted: () => Promise.resolve(true) },
  );
  const run = () =>
    service.publish(
      { tenantId: TENANT, organizationId: SCHOOL, userId: PERSON },
      {
        family: 'lms_guardian_material',
        intentId: 'intent-1',
        baseVersion: 0,
        requestedBy: ADMIN,
        reason: 'School review',
        evidenceRef: 'evidence-1',
        provenanceRef: 'provenance-1',
        effectiveFrom: new Date(),
        effectiveUntil: new Date(Date.now() + 60000),
        values: {
          purposes: ['learning'],
          projections: ['summary'],
          accommodationRules: [],
        },
      },
    );
  return { ...r, run, appended: r.tables.lms_access_policy_versions };
};

/** No student exists, so a held grant gets past approval to the subject refusal. */
const decision = (
  kind: 'guardian' | 'accommodation',
  revoke: boolean,
  arm?: (r: ReturnType<typeof race>) => void,
) => {
  const family =
    kind === 'guardian' ? 'lms.guardian_access' : 'lms.accommodations';
  const r = race(family, revoke);
  arm?.(r);
  const approvers = new LmsLifecycleApprovers(r.named);
  const admit = { isAdmitted: () => Promise.resolve(true) };
  const who = { tenantId: TENANT, organizationId: SCHOOL, userId: PERSON };
  const base = {
    intentId: 'intent-1',
    baseVersion: 0,
    requestedBy: ADMIN,
    reason: 'School review',
    evidenceRef: 'evidence-1',
    provenanceRef: 'provenance-1',
    effectiveFrom: new Date(),
    effectiveUntil: new Date(Date.now() + 60000),
    state: 'approved' as const,
  };
  return kind === 'guardian'
    ? new LmsGuardianGrantService(r.prisma, approvers, admit).decide(who, {
        ...base,
        target: {
          materialId: 'material-1',
          publicationVersion: 1,
          guardianUserId: ADMIN,
          studentId: 'student-1',
          purpose: 'learning',
          projection: 'summary',
          releaseProfileVersion: 'profile-1',
        },
      })
    : new LmsAccommodationGrantService(r.prisma, approvers, admit).decide(who, {
        ...base,
        target: {
          studentId: 'student-1',
          rule: 'school-rule',
          evidenceState: 'clear',
          evidence: {},
        },
      });
};

const evidence = (revoke: boolean) => {
  const r = race('lms.discussion_policy', revoke);
  const authority = new LmsLifecycleEvidenceAuthority(r.named);
  const effect = jest.fn(() =>
    Promise.resolve({ id: 'row', version: 1, supersedesId: null }),
  );
  const writer = new LmsEvidenceWriter(r.prisma, {
    isNamedApprover: (...args) => authority.isNamedApprover(...args),
    isOperationAdmitted: () => Promise.resolve(true),
  });
  const run = () =>
    writer.write(
      'discussion',
      { tenantId: TENANT, personId: PERSON, organizationIds: [SCHOOL] },
      {
        organizationId: SCHOOL,
        intentId: '00000000-0000-4000-8000-000000000001',
        baseVersion: 0,
        preparedBy: ADMIN,
        reason: 'School review',
        evidenceRef: 'evidence-1',
      },
      effect,
    );
  return { ...r, run, effect };
};

beforeEach(() => jest.mocked(writeAuditWithFact).mockReset());

const refusal = { response: { code: 'APPROVER_NOT_NAMED_YET' } };

it('race sentinel governance: appends while the grant stays, and nothing once it is revoked', async () => {
  const held = governance(false);
  await expect(held.run()).resolves.toMatchObject({ version_no: 1 });
  jest.mocked(writeAuditWithFact).mockClear();
  const revoked = governance(true);
  await expect(revoked.run()).rejects.toMatchObject(refusal);
  expect(revoked.appended.rows).toHaveLength(0);
  expect(writeAuditWithFact).not.toHaveBeenCalled();
});

it('race sentinel access: appends while the grant stays, and nothing once it is revoked', async () => {
  const held = access(false);
  await expect(held.run()).resolves.toMatchObject({ version: 1 });
  jest.mocked(writeAuditWithFact).mockClear();
  const revoked = access(true);
  await expect(revoked.run()).rejects.toMatchObject(refusal);
  expect(revoked.appended.rows).toHaveLength(0);
  expect(writeAuditWithFact).not.toHaveBeenCalled();
});

it.each(['guardian', 'accommodation'] as const)(
  'race sentinel %s decision: the in-transaction recheck refuses a revoked approver',
  async (kind) => {
    await expect(decision(kind, false)).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.SUBJECT_NOT_FOUND' },
    });
    await expect(decision(kind, true)).rejects.toMatchObject(refusal);
  },
);

/** AC7: revoked_at later than the caller's clock, as after a wait or with skew. */
const LATER = [
  ['during the wait', 1000],
  ['with a skewed clock', 3_600_000],
] as const;

describe.each(LATER)('a revocation committed %s', (_name, offset) => {
  const arm = (r: ReturnType<typeof race>) =>
    r.revokeDuringLockWait(new Date(Date.now() + offset));

  it.each([
    ['governance', governance],
    ['access policy', access],
    ['evidence', evidence],
  ] as const)(
    'lock wait sentinel %s: the append is refused',
    async (_kind, build) => {
      const waiting = build(false);
      arm(waiting);
      await expect(waiting.run()).rejects.toMatchObject(refusal);
      expect(writeAuditWithFact).not.toHaveBeenCalled();
    },
  );

  it.each(['guardian', 'accommodation'] as const)(
    'lock wait sentinel %s decision: the append is refused',
    async (kind) => {
      await expect(decision(kind, false, arm)).rejects.toMatchObject(refusal);
    },
  );
});

it('lock wait sentinel clock: takes the evaluation time from the database after the lock', async () => {
  const waiting = governance(false);
  waiting.w.db.access_grants.rows.forEach((row) => {
    if (row.principal_id === PERSON)
      row.effective_to = new Date('2099-01-01T00:00:00Z');
  });
  // The frozen check reads the database clock on every call: the pre-check
  // sees today, the read after the lock sees 2100.
  const clock = (iso: string) => [
    { epoch_ms: Date.parse(iso), isolation: 'read committed' },
  ];
  // A tagged template is a published-rule read: none is published here.
  const instants = [new Date().toISOString()];
  waiting.w.db.$queryRaw.mockImplementation((query) =>
    Promise.resolve(
      Array.isArray(query)
        ? []
        : clock(instants.shift() ?? '2100-01-01T00:00:00Z'),
    ),
  );
  await expect(waiting.run()).rejects.toMatchObject(refusal);
  const { calls, invocationCallOrder } = waiting.w.db.$queryRaw.mock;
  const clockReads = invocationCallOrder.filter(
    (_order, index) => !Array.isArray(calls[index][0]),
  );
  expect(clockReads).toHaveLength(2);
  expect(waiting.w.db.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
    clockReads[1],
  );
});

it('race sentinel evidence: appends while the grant stays, and nothing once it is revoked', async () => {
  const held = evidence(false);
  await expect(held.run()).resolves.toMatchObject({ version: 1 });
  jest.mocked(writeAuditWithFact).mockClear();
  const revoked = evidence(true);
  await expect(revoked.run()).rejects.toMatchObject(refusal);
  expect(revoked.effect).not.toHaveBeenCalled();
  expect(writeAuditWithFact).not.toHaveBeenCalled();
});
