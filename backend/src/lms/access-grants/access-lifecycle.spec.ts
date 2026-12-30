import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { LmsAccessPolicyService } from './access-policy.service';
import { LmsGuardianGrantService } from './guardian-grant.service';
import { LmsAccommodationGrantService } from './accommodation-grant.service';
import { LmsChannelAuthorizationService } from './channel-authorization.service';
import {
  assertDecision,
  canonical,
  REFUSE_ACCESS_ADMISSION,
  REFUSE_NAMED_APPROVER,
  type AccessActor,
  type DecisionInput,
} from './access-governance';
import {
  activeDecision,
  evidenceIsClear,
  receiptTarget,
} from './decision-receipt';
import { assertGuardianContext } from './guardian-context';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({ id: 'audit-1' }),
}));

const actor: AccessActor = {
  tenantId: 'tenant-1',
  organizationId: 'school-1',
  userId: 'approver-1',
};
const now = new Date('2026-12-22T12:00:00Z');
const decision: DecisionInput = {
  intentId: 'intent-1',
  baseVersion: 0,
  requestedBy: 'requester-1',
  reason: 'School decision',
  evidenceRef: 'evidence-1',
  provenanceRef: 'source-1',
  effectiveFrom: new Date('2026-12-01T00:00:00Z'),
  // The services read the real clock: keep the window far out, never near.
  effectiveUntil: new Date('2099-01-01T00:00:00Z'),
};
const target = {
  materialId: 'material-1',
  studentId: 'student-1',
  guardianUserId: 'guardian-1',
  purpose: 'learning_content',
  projection: 'summary' as const,
  publicationVersion: 3,
  releaseProfileVersion: 'profile-1',
};
const accommodation = {
  studentId: 'student-1',
  rule: 'school-rule-1',
  evidenceState: 'clear' as const,
  evidence: { source: 'school-evidence-1' },
};
const values = {
  purposes: ['learning_content'],
  projections: ['summary', 'content'],
  accommodationRules: [],
};
const accommodationValues = {
  purposes: [],
  projections: [],
  accommodationRules: ['school-rule-1'],
};
/** The typed columns a published policy version stores. */
const columns = (of: typeof values | typeof accommodationValues) => ({
  purposes: of.purposes,
  projections: of.projections,
  accommodation_rules: of.accommodationRules,
});

function harness() {
  const prisma = new PrismaService();
  const approvers = { isNamedApprover: jest.fn().mockResolvedValue(true) };
  const admission = { isAdmitted: jest.fn().mockResolvedValue(true) };
  const policy = {
    id: 'policy-1',
    version_no: 1,
    ...columns(values),
    effective_from: decision.effectiveFrom,
    effective_until: decision.effectiveUntil,
  };
  prisma.$transaction = jest
    .fn()
    .mockImplementation(
      (fn: (tx: Prisma.TransactionClient) => Promise<unknown>) => fn(prisma),
    );
  prisma.lms_access_policy_versions.findFirst = jest
    .fn()
    .mockResolvedValue(policy);
  prisma.lms_access_policy_versions.create = jest
    .fn()
    .mockImplementation(({ data }) =>
      Promise.resolve({ id: 'policy-2', ...data }),
    );
  prisma.lms_guardian_grant_decisions.findFirst = jest
    .fn()
    .mockResolvedValue(null);
  prisma.lms_guardian_grant_decisions.create = jest
    .fn()
    .mockImplementation(({ data }) =>
      Promise.resolve({ id: 'guardian-decision-1', ...data }),
    );
  prisma.lms_accommodation_decisions.findFirst = jest
    .fn()
    .mockResolvedValue(null);
  prisma.lms_accommodation_decisions.create = jest
    .fn()
    .mockImplementation(({ data }) =>
      Promise.resolve({ id: 'accommodation-decision-1', ...data }),
    );
  prisma.lms_material_guardian_grants.findFirst = jest
    .fn()
    .mockResolvedValue(null);
  prisma.lms_material_guardian_grants.create = jest
    .fn()
    .mockResolvedValue({ id: 'grant-1' });
  prisma.lms_accommodation_partitions.findFirst = jest
    .fn()
    .mockResolvedValue(null);
  prisma.lms_accommodation_partitions.create = jest
    .fn()
    .mockResolvedValue({ id: 'partition-1' });
  prisma.students.findFirst = jest
    .fn()
    .mockResolvedValue({ id: 'student-1', profile_id: 'learner-user-1' });
  prisma.schools.findFirst = jest
    .fn()
    .mockResolvedValue({ id: 'school-profile-1' });
  prisma.$executeRaw = jest.fn().mockResolvedValue(1);
  prisma.profiles.findFirst = jest.fn().mockResolvedValue({ id: 'drafter' });
  prisma.lms_capability_profile.findFirst = jest
    .fn()
    .mockResolvedValue({ id: 'profile-1' });
  prisma.course_materials.findFirst = jest.fn().mockResolvedValue({
    id: 'material-1',
    class_id: 'class-1',
    course_id: null,
  });
  prisma.student_guardians.findFirst = jest
    .fn()
    .mockResolvedValue({ id: 'link-1' });
  prisma.student_enrollments.findFirst = jest
    .fn()
    .mockResolvedValue({ id: 'enrollment-1' });
  prisma.student_course_enrollments.findFirst = jest
    .fn()
    .mockResolvedValue({ id: 'course-enrollment-1' });
  return {
    prisma,
    approvers,
    admission,
    policy,
    policies: new LmsAccessPolicyService(prisma, approvers, admission),
    guardians: new LmsGuardianGrantService(prisma, approvers, admission),
    accommodations: new LmsAccommodationGrantService(
      prisma,
      approvers,
      admission,
    ),
  };
}
const gi = () => ({ ...decision, target, state: 'approved' as const });
const ai = () => ({
  ...decision,
  target: accommodation,
  state: 'approved' as const,
});
const pi = () => ({
  ...decision,
  family: 'lms_guardian_material' as const,
  values,
});
function stored(input: unknown, extra: Record<string, unknown> = {}) {
  return {
    id: 'decision-1',
    version_no: 1,
    state: 'approved',
    record_ref: 'partition-1',
    effective_from: decision.effectiveFrom,
    effective_until: decision.effectiveUntil,
    request: canonical({ actor, input }),
    ...extra,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('published access policy', () => {
  it('publishes a separate immutable school version with atomic metadata-only audit', async () => {
    const h = harness();
    jest
      .mocked(h.prisma.lms_access_policy_versions.findFirst)
      .mockResolvedValue(null);
    expect(await h.policies.publish(actor, pi())).toEqual({
      id: 'policy-2',
      version: 1,
    });
    expect(h.prisma.lms_access_policy_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        version_no: 1,
        actor_id: actor.userId,
        operation_id: 'lms.access.policy.publish',
        requested_by: decision.requestedBy,
        ...columns(values),
      }),
    });
    expect(jest.mocked(writeAuditWithFact).mock.calls[0][1]).toEqual({
      data: expect.objectContaining({
        action: 'lms.access.policy.publish',
        school_id: actor.organizationId,
      }),
    });
  });
  it('publishes accommodation policy without inventing values', async () => {
    const h = harness();
    jest
      .mocked(h.prisma.lms_access_policy_versions.findFirst)
      .mockResolvedValue(null);
    await h.policies.publish(actor, {
      ...pi(),
      family: 'lms_accommodation',
      values: accommodationValues,
    });
    expect(h.prisma.lms_access_policy_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining(columns(accommodationValues)),
    });
  });
  it('replays the exact original policy and refuses changed intent', async () => {
    const h = harness();
    jest
      .mocked(h.prisma.lms_access_policy_versions.findFirst)
      .mockResolvedValue(stored(pi()));
    expect(await h.policies.publish(actor, pi())).toEqual({
      id: 'decision-1',
      version: 1,
    });
    await expect(
      h.policies.publish(actor, { ...pi(), reason: 'different' }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.INTENT_CONFLICT' },
    });
    expect(h.prisma.lms_access_policy_versions.create).not.toHaveBeenCalled();
  });
  it('refuses stale policy base', async () => {
    const h = harness();
    jest
      .mocked(h.prisma.lms_access_policy_versions.findFirst)
      .mockResolvedValueOnce(null);
    await expect(h.policies.publish(actor, pi())).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.BASE_VERSION_STALE' },
    });
  });
  it.each([
    { ...values, purposes: [] },
    { ...values, projections: [] },
    { ...values, projections: ['private'] },
    { ...values, purposes: [' ', ' '] },
    { ...values, accommodationRules: ['rule-1'] },
  ])('refuses invalid guardian policy %j', async (invalid) => {
    await expect(
      harness().policies.publish(actor, { ...pi(), values: invalid }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.POLICY_INVALID' },
    });
  });
  it.each([
    { ...accommodationValues, accommodationRules: [] },
    { ...accommodationValues, projections: ['summary'] },
    { ...accommodationValues, purposes: ['learning_content'] },
  ])('refuses invalid accommodation policy %j', async (invalid) => {
    await expect(
      harness().policies.publish(actor, {
        ...pi(),
        family: 'lms_accommodation',
        values: invalid,
      }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.POLICY_INVALID' },
    });
  });
});

describe('J145 guardian publication lifecycle', () => {
  it('creates the scoped grant and exact publication receipt without leaking evidence', async () => {
    const h = harness();
    expect(await h.guardians.decide(actor, gi())).toEqual({
      id: 'guardian-decision-1',
      version: 1,
    });
    expect(h.approvers.isNamedApprover.mock.calls[0].slice(0, 3)).toEqual([
      'school-1',
      'lms_guardian_material',
      'approver-1',
    ]);
    expect(h.prisma.lms_material_guardian_grants.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        student_id: 'student-1',
        material_id: 'material-1',
        purpose: 'learning_content',
        projection: 'summary',
      }),
    });
    expect(h.prisma.course_materials.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        publication_version_no: 3,
      }),
    });
    expect(h.prisma.lms_guardian_grant_decisions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        policy_id: 'policy-1',
        record_ref: 'grant-1',
        operation_id: 'lms.access.guardian.decide',
        version_no: 1,
        request: canonical({ actor, input: gi() }),
      }),
    });
  });
  it('requires a school-named guardian approver (mutation sentinel J145)', async () => {
    const h = harness();
    h.approvers.isNamedApprover.mockResolvedValue(false);
    await expect(h.guardians.decide(actor, gi())).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.NAMED_APPROVER_REQUIRED' },
    });
    expect(h.prisma.lms_guardian_grant_decisions.create).not.toHaveBeenCalled();
  });
  it('replays, refuses changed retries, and never creates a duplicate grant', async () => {
    const h = harness();
    jest
      .mocked(h.prisma.lms_guardian_grant_decisions.findFirst)
      .mockResolvedValue(stored(gi()));
    expect(await h.guardians.decide(actor, gi())).toEqual({
      id: 'decision-1',
      version: 1,
    });
    await expect(
      h.guardians.decide(actor, { ...gi(), reason: 'changed' }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.INTENT_CONFLICT' },
    });
    expect(h.prisma.lms_material_guardian_grants.create).not.toHaveBeenCalled();
  });
  it('appends correction and revocation without changing stored rows', async () => {
    const h = harness();
    jest
      .mocked(h.prisma.lms_guardian_grant_decisions.findFirst)
      .mockImplementation(
        jest.fn(({ where }) =>
          Promise.resolve(where.intent_id ? null : stored(gi())),
        ),
      );
    jest
      .mocked(h.prisma.lms_material_guardian_grants.findFirst)
      .mockResolvedValue({ id: 'grant-1' });
    await h.guardians.decide(actor, { ...gi(), baseVersion: 1 });
    expect(h.prisma.lms_material_guardian_grants.create).not.toHaveBeenCalled();
    await h.guardians.decide(actor, {
      ...gi(),
      baseVersion: 1,
      state: 'revoked',
    });
    expect(
      h.prisma.lms_guardian_grant_decisions.create,
    ).toHaveBeenLastCalledWith({
      data: expect.objectContaining({
        state: 'revoked',
        record_ref: null,
        version_no: 2,
      }),
    });
  });
  it('refuses to import an unmanaged legacy grant', async () => {
    const h = harness();
    jest
      .mocked(h.prisma.lms_material_guardian_grants.findFirst)
      .mockResolvedValue({ id: 'legacy-1' });
    await expect(h.guardians.decide(actor, gi())).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.LEGACY_GRANT_REQUIRES_REVIEW' },
    });
  });
  it('refuses stale base, absent revocation and repeated revocation', async () => {
    const h = harness();
    await expect(
      h.guardians.decide(actor, { ...gi(), baseVersion: 1 }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.BASE_VERSION_STALE' },
    });
    await expect(
      h.guardians.decide(actor, { ...gi(), state: 'revoked' }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.GRANT_NOT_ACTIVE' },
    });
    jest
      .mocked(h.prisma.lms_guardian_grant_decisions.findFirst)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(stored(gi(), { state: 'revoked' }));
    await expect(
      h.guardians.decide(actor, { ...gi(), baseVersion: 1, state: 'revoked' }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.GRANT_NOT_ACTIVE' },
    });
  });
  it.each(['other-purpose', 'learning_content'])(
    'refuses purpose/projection outside signed policy: %s',
    async (purpose) => {
      const h = harness();
      h.policy.projections = [];
      await expect(
        h.guardians.decide(actor, { ...gi(), target: { ...target, purpose } }),
      ).rejects.toMatchObject({
        response: { code: 'LMS.ACCESS.POLICY_DENIED' },
      });
    },
  );
  it('authorizes only the exact target while current relationships remain valid', async () => {
    const h = harness();
    jest
      .mocked(h.prisma.lms_guardian_grant_decisions.findFirst)
      .mockResolvedValue(stored(gi()));
    jest
      .mocked(h.prisma.lms_material_guardian_grants.findFirst)
      .mockResolvedValue({ id: 'grant-1' });
    const guardian = { ...actor, userId: target.guardianUserId };
    expect(await h.guardians.authorize(guardian, target, now)).toEqual({
      projection: 'summary',
      decisionId: 'decision-1',
    });
    await expect(
      h.guardians.authorize(actor, target, now),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.GUARDIAN_SCOPE_DENIED' },
    });
    await expect(
      h.guardians.authorize(
        guardian,
        { ...target, publicationVersion: 4 },
        now,
      ),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.GRANT_NOT_ACTIVE' },
    });
    jest.mocked(h.prisma.student_guardians.findFirst).mockResolvedValue(null);
    await expect(
      h.guardians.authorize(guardian, target, now),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.GUARDIAN_SCOPE_DENIED' },
    });
  });
  it('refuses externally revoked grants and a self-subject account', async () => {
    const h = harness();
    jest
      .mocked(h.prisma.lms_guardian_grant_decisions.findFirst)
      .mockResolvedValue(stored(gi()));
    await expect(
      h.guardians.authorize(
        { ...actor, userId: target.guardianUserId },
        target,
        now,
      ),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.GRANT_NOT_ACTIVE' },
    });
    jest
      .mocked(h.prisma.lms_guardian_grant_decisions.findFirst)
      .mockResolvedValue(null);
    jest
      .mocked(h.prisma.students.findFirst)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ profile_id: actor.userId });
    await expect(h.guardians.decide(actor, gi())).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.SUBJECT_NOT_FOUND' },
    });
    await expect(h.guardians.decide(actor, gi())).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.SELF_APPROVAL_DENIED' },
    });
  });
  it.each([
    null,
    stored(gi(), { state: 'revoked' }),
    stored(gi(), { effective_until: now }),
    stored(gi(), { effective_from: new Date('2098-01-01') }),
  ])('refuses unavailable or expired guardian decision', async (row) => {
    const h = harness();
    jest
      .mocked(h.prisma.lms_guardian_grant_decisions.findFirst)
      .mockResolvedValue(row);
    await expect(
      h.guardians.authorize(
        { ...actor, userId: target.guardianUserId },
        target,
        now,
      ),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.GRANT_NOT_ACTIVE' },
    });
  });
});

describe('J146 protected accommodation lifecycle', () => {
  function world() {
    const h = harness();
    Object.assign(h.policy, columns(accommodationValues));
    return h;
  }
  it('appends protected evidence and returns only the opaque reference', async () => {
    const h = world();
    expect(await h.accommodations.decide(actor, ai())).toEqual({
      id: 'accommodation-decision-1',
      version: 1,
      accommodationRef: 'partition-1',
    });
    expect(h.prisma.lms_accommodation_partitions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        owner_ref: 'student-1',
        version_no: 1,
        operation_id: 'lms.access.accommodation.decide',
        payload: expect.objectContaining({
          evidence_state: 'clear',
          evidence: accommodation.evidence,
          policy_id: 'policy-1',
        }),
      }),
    });
    expect(
      JSON.stringify(
        jest.mocked(writeAuditWithFact).mock.calls.map((call) => call[1]),
      ),
    ).not.toContain('school-evidence-1');
  });
  it('requires a distinct named accommodation approver (mutation sentinel J146)', async () => {
    const h = world();
    h.approvers.isNamedApprover.mockResolvedValue(false);
    await expect(h.accommodations.decide(actor, ai())).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.NAMED_APPROVER_REQUIRED' },
    });
  });
  it('replays exact decisions and rejects conflicting retries', async () => {
    const h = world();
    jest
      .mocked(h.prisma.lms_accommodation_decisions.findFirst)
      .mockResolvedValue(stored(ai()));
    expect(await h.accommodations.decide(actor, ai())).toEqual({
      id: 'decision-1',
      version: 1,
      accommodationRef: 'partition-1',
    });
    await expect(
      h.accommodations.decide(actor, { ...ai(), evidenceRef: 'changed' }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.INTENT_CONFLICT' },
    });
  });
  it('corrects by appending a new protected version then appends a revocation', async () => {
    const h = world();
    jest
      .mocked(h.prisma.lms_accommodation_decisions.findFirst)
      .mockImplementation(
        jest.fn(({ where }) =>
          Promise.resolve(where.intent_id ? null : stored(ai())),
        ),
      );
    jest
      .mocked(h.prisma.lms_accommodation_partitions.findFirst)
      .mockResolvedValue({ version_no: 1 });
    await h.accommodations.decide(actor, { ...ai(), baseVersion: 1 });
    expect(h.prisma.lms_accommodation_partitions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ version_no: 2 }),
    });
    await h.accommodations.decide(actor, {
      ...ai(),
      baseVersion: 1,
      state: 'revoked',
    });
    expect(
      h.prisma.lms_accommodation_decisions.create,
    ).toHaveBeenLastCalledWith({
      data: expect.objectContaining({ state: 'revoked', record_ref: null }),
    });
  });
  it('refuses unmanaged partitions, missing subject, self approval and unapproved rules', async () => {
    const h = world();
    jest
      .mocked(h.prisma.lms_accommodation_partitions.findFirst)
      .mockResolvedValue({ version_no: 1 });
    await expect(h.accommodations.decide(actor, ai())).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.LEGACY_PARTITION_REQUIRES_REVIEW' },
    });
    jest
      .mocked(h.prisma.students.findFirst)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ profile_id: actor.userId })
      .mockResolvedValueOnce({ id: 'student-1' });
    await expect(h.accommodations.decide(actor, ai())).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.SUBJECT_NOT_FOUND' },
    });
    await expect(h.accommodations.decide(actor, ai())).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.SELF_APPROVAL_DENIED' },
    });
    await expect(
      h.accommodations.decide(actor, {
        ...ai(),
        target: { ...accommodation, rule: 'unapproved' },
      }),
    ).rejects.toMatchObject({ response: { code: 'LMS.ACCESS.POLICY_DENIED' } });
  });
  it('refuses stale bases and revocations without an active decision', async () => {
    const h = world();
    await expect(
      h.accommodations.decide(actor, { ...ai(), baseVersion: 1 }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.BASE_VERSION_STALE' },
    });
    await expect(
      h.accommodations.decide(actor, { ...ai(), state: 'revoked' }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.GRANT_NOT_ACTIVE' },
    });
    jest
      .mocked(h.prisma.lms_accommodation_decisions.findFirst)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(stored(ai(), { state: 'revoked' }));
    await expect(
      h.accommodations.decide(actor, {
        ...ai(),
        baseVersion: 1,
        state: 'revoked',
      }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.GRANT_NOT_ACTIVE' },
    });
  });
  it('retains unknown evidence distinctly and never admits it as clear', async () => {
    const h = world();
    const input = {
      ...ai(),
      target: { ...accommodation, evidenceState: 'unknown' as const },
    };
    await h.accommodations.decide(actor, input);
    jest
      .mocked(h.prisma.lms_accommodation_decisions.findFirst)
      .mockResolvedValue(stored(input));
    await expect(
      h.accommodations.current(actor, 'student-1', now),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.EVIDENCE_UNKNOWN' },
    });
    jest
      .mocked(h.prisma.lms_accommodation_decisions.findFirst)
      .mockResolvedValue(stored(ai()));
    expect(await h.accommodations.current(actor, 'student-1', now)).toEqual({
      id: 'decision-1',
      version: 1,
      accommodationRef: 'partition-1',
    });
  });
  it.each([
    null,
    stored(ai(), { state: 'revoked' }),
    stored(ai(), { effective_until: now }),
  ])('refuses unavailable current accommodation', async (row) => {
    const h = world();
    jest
      .mocked(h.prisma.lms_accommodation_decisions.findFirst)
      .mockResolvedValue(row);
    await expect(
      h.accommodations.current(actor, 'student-1', now),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.GRANT_NOT_ACTIVE' },
    });
  });
});

describe('shared fail-closed boundaries', () => {
  it('requires a same-tenant operational school before writing a decision', async () => {
    const h = harness();
    jest.mocked(h.prisma.schools.findFirst).mockResolvedValue(null);
    await expect(h.guardians.decide(actor, gi())).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.SCHOOL_NOT_FOUND' },
    });
    expect(h.prisma.schools.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
      },
      select: { id: true },
    });
    expect(h.prisma.lms_guardian_grant_decisions.create).not.toHaveBeenCalled();
  });
  it.each(['policy', 'guardian', 'accommodation'] as const)(
    'revalidates %s admission inside the write transaction',
    async (kind) => {
      const h = harness();
      h.admission.isAdmitted
        .mockResolvedValueOnce(true)
        .mockResolvedValueOnce(false);
      const result =
        kind === 'policy'
          ? h.policies.publish(actor, pi())
          : kind === 'guardian'
            ? h.guardians.decide(actor, gi())
            : h.accommodations.decide(actor, ai());
      await expect(result).rejects.toMatchObject({
        response: { code: 'LMS.ACCESS.OPERATION_NOT_AVAILABLE' },
      });
      expect(h.admission.isAdmitted.mock.calls[1][2]).toBeDefined();
      expect(h.prisma.lms_access_policy_versions.create).not.toHaveBeenCalled();
      expect(
        h.prisma.lms_guardian_grant_decisions.create,
      ).not.toHaveBeenCalled();
      expect(
        h.prisma.lms_accommodation_decisions.create,
      ).not.toHaveBeenCalled();
    },
  );
  it.each(['policy', 'guardian', 'accommodation'] as const)(
    'revalidates the %s approver inside the write transaction',
    async (kind) => {
      const h = harness();
      h.approvers.isNamedApprover
        .mockResolvedValueOnce(true)
        .mockResolvedValueOnce(false);
      const result =
        kind === 'policy'
          ? h.policies.publish(actor, pi())
          : kind === 'guardian'
            ? h.guardians.decide(actor, gi())
            : h.accommodations.decide(actor, ai());
      await expect(result).rejects.toMatchObject({
        response: { code: 'LMS.ACCESS.NAMED_APPROVER_REQUIRED' },
      });
      expect(h.approvers.isNamedApprover.mock.calls[1][3]).toBeDefined();
      expect(h.prisma.lms_access_policy_versions.create).not.toHaveBeenCalled();
      expect(
        h.prisma.lms_guardian_grant_decisions.create,
      ).not.toHaveBeenCalled();
      expect(
        h.prisma.lms_accommodation_decisions.create,
      ).not.toHaveBeenCalled();
    },
  );
  it('revalidates guardian read admission inside its transaction', async () => {
    const h = harness();
    h.admission.isAdmitted
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    await expect(
      h.guardians.authorize(
        { ...actor, userId: target.guardianUserId },
        target,
      ),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.OPERATION_NOT_AVAILABLE' },
    });
  });
  it('default ports refuse rather than infer authority', async () => {
    expect(
      await REFUSE_NAMED_APPROVER.isNamedApprover(
        'school-1',
        'lms_guardian_material',
        'admin-1',
      ),
    ).toBe(false);
    expect(await REFUSE_ACCESS_ADMISSION.isAdmitted(actor, 'operation-1')).toBe(
      false,
    );
    const h = harness();
    await expect(
      new LmsAccessPolicyService(h.prisma).publish(actor, pi()),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.OPERATION_NOT_AVAILABLE' },
    });
    await expect(
      new LmsGuardianGrantService(h.prisma).decide(actor, gi()),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.OPERATION_NOT_AVAILABLE' },
    });
    await expect(
      new LmsAccommodationGrantService(h.prisma).decide(actor, ai()),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.OPERATION_NOT_AVAILABLE' },
    });
    h.admission.isAdmitted.mockResolvedValue(false);
    await expect(
      h.guardians.authorize(
        { ...actor, userId: target.guardianUserId },
        target,
      ),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.OPERATION_NOT_AVAILABLE' },
    });
    await expect(
      h.accommodations.current(actor, 'student-1'),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.OPERATION_NOT_AVAILABLE' },
    });
  });
  it('refuses self-approval and self-subject across ceremonies', async () => {
    const h = harness();
    await expect(
      h.policies.publish(actor, { ...pi(), requestedBy: actor.userId }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.SELF_APPROVAL_DENIED' },
    });
    await expect(
      h.guardians.decide(actor, {
        ...gi(),
        target: { ...target, guardianUserId: actor.userId },
      }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.SELF_APPROVAL_DENIED' },
    });
    await expect(
      h.guardians.decide(actor, {
        ...gi(),
        target: { ...target, studentId: actor.userId },
      }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.SELF_APPROVAL_DENIED' },
    });
  });
  it.each([
    null,
    {
      effective_from: new Date('2098-01-01'),
      effective_until: decision.effectiveUntil,
    },
    {
      effective_from: decision.effectiveFrom,
      effective_until: new Date('2026-01-01'),
    },
  ])('requires a current published policy', async (row) => {
    const h = harness();
    jest
      .mocked(h.prisma.lms_access_policy_versions.findFirst)
      .mockResolvedValue(row);
    await expect(h.guardians.decide(actor, gi())).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.POLICY_NOT_CONFIGURED' },
    });
  });
  it.each(['profile', 'material', 'relationship', 'enrollment'])(
    'refuses removed %s',
    async (missing) => {
      const h = harness();
      if (missing === 'profile')
        jest
          .mocked(h.prisma.lms_capability_profile.findFirst)
          .mockResolvedValue(null);
      if (missing === 'material')
        jest
          .mocked(h.prisma.course_materials.findFirst)
          .mockResolvedValue(null);
      if (missing === 'relationship')
        jest
          .mocked(h.prisma.student_guardians.findFirst)
          .mockResolvedValue(null);
      if (missing === 'enrollment')
        jest
          .mocked(h.prisma.student_enrollments.findFirst)
          .mockResolvedValue(null);
      await expect(h.guardians.decide(actor, gi())).rejects.toMatchObject({
        response: { code: 'LMS.ACCESS.GUARDIAN_SCOPE_DENIED' },
      });
    },
  );
  it('supports current tertiary enrolment and refuses an unanchored material', async () => {
    const h = harness();
    jest
      .mocked(h.prisma.course_materials.findFirst)
      .mockResolvedValue({ class_id: null, course_id: 'course-1' });
    await assertGuardianContext(h.prisma, actor, target);
    expect(h.prisma.student_course_enrollments.findFirst).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: 'tenant-1',
        student_id: 'student-1',
        course_id: 'course-1',
      }),
    });
    jest
      .mocked(h.prisma.course_materials.findFirst)
      .mockResolvedValue({ class_id: null, course_id: null });
    await expect(
      assertGuardianContext(h.prisma, actor, target),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.GUARDIAN_SCOPE_DENIED' },
    });
  });
  it('propagates store and audit failures without returning success', async () => {
    const h = harness();
    jest
      .mocked(h.prisma.lms_guardian_grant_decisions.create)
      .mockRejectedValueOnce(new Error('store unavailable'));
    await expect(h.guardians.decide(actor, gi())).rejects.toThrow(
      'store unavailable',
    );
    jest
      .mocked(writeAuditWithFact)
      .mockRejectedValueOnce(new Error('audit unavailable'));
    await expect(h.guardians.decide(actor, gi())).rejects.toThrow(
      'audit unavailable',
    );
  });
  it.each([
    { baseVersion: -1 },
    { baseVersion: 0.5 },
    { reason: ' ' },
    { intentId: '' },
    { effectiveFrom: new Date('invalid') },
    { effectiveUntil: decision.effectiveFrom },
  ])('refuses malformed decision %j', async (bad) => {
    expect(() => assertDecision({ ...decision, ...bad })).toThrow();
  });
  it('canonicalizes nested input independent of key order and refuses invalid receipts', () => {
    expect(canonical({ b: [2, null], a: { c: true } })).toBe(
      canonical({ a: { c: true }, b: [2, null] }),
    );
    expect(canonical(undefined)).toBe('null');
    expect(() => receiptTarget('{}')).toThrow();
    expect(() => receiptTarget('{"input":null}')).toThrow();
    expect(() => receiptTarget('invalid')).toThrow();
    expect(evidenceIsClear('{"input":{"target":null}}')).toBe(false);
    expect(
      activeDecision(
        {
          state: 'approved',
          effective_from: now,
          effective_until: new Date('2027-01-01'),
        },
        now,
      ),
    ).toBe(true);
  });
});

describe('J191 channel refusal', () => {
  it.each(['sms_assignment_notice', 'ussd_grades'] as const)(
    'keeps %s visibly not available (mutation sentinel J191)',
    (channel) => {
      expect(() =>
        new LmsChannelAuthorizationService().decide(channel),
      ).toThrow('This channel is not available.');
      try {
        new LmsChannelAuthorizationService().decide(channel);
      } catch (error) {
        expect(error).toMatchObject({
          response: {
            code: ErrorCode.LMS_OFFLINE_CHANNEL_DENIED,
            details: { channel, reason: 'owner_decision_required' },
          },
        });
      }
    },
  );
});
