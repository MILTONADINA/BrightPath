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
  const grant = w.nominated({ operations: [approverOperation(family)] });
  const tables = {
    schools: memoryTable([{ tenant_id: TENANT, organization_id: SCHOOL }]),
    lms_governance_versions: memoryTable(),
    lms_access_policy_versions: memoryTable(),
    lms_guardian_grant_decisions: memoryTable(),
    lms_accommodation_decisions: memoryTable(),
    students: memoryTable(),
  };
  Object.assign(w.db, tables);
  const prisma = asPrisma({
    ...w.db,
    $transaction: async (
      work: (tx: Prisma.TransactionClient) => Promise<unknown>,
    ) => {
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
  return { w, prisma, named, tables };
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
const decision = (kind: 'guardian' | 'accommodation', revoke: boolean) => {
  const family =
    kind === 'guardian' ? 'lms.guardian_access' : 'lms.accommodations';
  const r = race(family, revoke);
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

it('race sentinel evidence: appends while the grant stays, and nothing once it is revoked', async () => {
  const held = evidence(false);
  await expect(held.run()).resolves.toMatchObject({ version: 1 });
  jest.mocked(writeAuditWithFact).mockClear();
  const revoked = evidence(true);
  await expect(revoked.run()).rejects.toMatchObject(refusal);
  expect(revoked.effect).not.toHaveBeenCalled();
  expect(writeAuditWithFact).not.toHaveBeenCalled();
});
