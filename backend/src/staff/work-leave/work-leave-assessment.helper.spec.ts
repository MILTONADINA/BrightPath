import { Prisma } from '@prisma/client';
import {
  publishCriteria,
  readAssessment,
  recordAssessment,
} from './work-leave-assessment.helper';
import { requestDigest } from './work-leave-access.helper';
import {
  actor,
  auditedTypes,
  fakeDeps,
  ORG,
  OTHER_ORG,
  STAFF_ID,
  TENANT,
  uuid,
} from './work-leave-fixture.spec-helper';

const criteria = {
  id: uuid(70),
  state: 'PUBLISHED',
  purpose: 'DEVELOPMENT',
  organization_id: ORG,
  permitted_sources: ['LESSON_OBSERVATION'],
  criteria: [{ code: 'PLANNING' }],
};
const body = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: uuid(1),
    staff_id: STAFF_ID,
    purpose: 'DEVELOPMENT',
    criteria_version_id: uuid(70),
    source_refs: [{ kind: 'LESSON_OBSERVATION', ref: 'OBS-1', version: '1' }],
    ratings: [{ criterion_code: 'PLANNING', rating: 'DEVELOPING' }],
    reasons: 'Observed',
    ...over,
  }) as never;

function assessor(latestId = uuid(70)) {
  const f = fakeDeps({
    ports: { conflicts: { isConflicted: async () => false } },
  });
  f.prisma.performance_criteria_versions.findFirst.mockImplementation(
    async (a: { where: { id?: string } }) =>
      a.where.id ? criteria : { id: latestId },
  );
  return f;
}

describe('publishCriteria', () => {
  const pub = {
    intent_id: uuid(2),
    organization_id: ORG,
    purpose: 'DEVELOPMENT',
    criteria: [{ code: 'PLANNING' }],
    permitted_sources: ['LESSON_OBSERVATION'],
  } as never;

  it('publishes the next version for the purpose and audits it', async () => {
    const f = fakeDeps();
    f.prisma.performance_criteria_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ version: 3 });
    const row = await publishCriteria(f.deps, actor, pub);
    expect(row).toMatchObject({
      version: 4,
      state: 'PUBLISHED',
      tenant_id: TENANT,
      published_by: actor.actorUserId,
    });
    expect(auditedTypes(f.audit)).toEqual(['assessment.criteria.published']);
  });

  it('starts at version 1 when none exist', async () => {
    const f = fakeDeps();
    await expect(publishCriteria(f.deps, actor, pub)).resolves.toMatchObject({
      version: 1,
    });
  });

  it('replays the same intent and rejects a different body under it', async () => {
    const f = fakeDeps();
    const prior = { id: 'p', request_digest: requestDigest(pub) };
    f.prisma.performance_criteria_versions.findFirst.mockResolvedValue(prior);
    await expect(publishCriteria(f.deps, actor, pub)).resolves.toBe(prior);
    f.prisma.performance_criteria_versions.findFirst.mockResolvedValue({
      ...prior,
      request_digest: 'other',
    });
    await expect(publishCriteria(f.deps, actor, pub)).rejects.toMatchObject({
      status: 409,
    });
    expect(
      f.prisma.performance_criteria_versions.create,
    ).not.toHaveBeenCalled();
  });

  it('refuses a school outside the actor scope', async () => {
    const f = fakeDeps();
    await expect(
      publishCriteria(f.deps, actor, {
        ...(pub as object),
        organization_id: OTHER_ORG,
      } as never),
    ).rejects.toBeDefined();
    expect(
      f.prisma.performance_criteria_versions.create,
    ).not.toHaveBeenCalled();
  });
});

describe('recordAssessment', () => {
  it('replays a prior version for the same intent', async () => {
    const f = assessor();
    f.prisma.performance_assessment_versions.findFirst.mockResolvedValue({
      assessment_id: 'a1',
      version: 2,
      corrects_version_id: 'v1',
      request_digest: requestDigest(body()),
    });
    await expect(recordAssessment(f.deps, actor, body())).resolves.toEqual({
      assessment_id: 'a1',
      version: 2,
      corrects_version_id: 'v1',
    });
    expect(f.prisma.performance_assessments.create).not.toHaveBeenCalled();
  });

  it('refuses when the criteria are not the latest version', async () => {
    const f = assessor(uuid(71));
    await expect(recordAssessment(f.deps, actor, body())).rejects.toMatchObject(
      { code: expect.stringContaining('WORK_LEAVE') },
    );
    expect(f.prisma.performance_assessments.create).not.toHaveBeenCalled();
  });

  it('refuses a rating against an undeclared criterion', async () => {
    const f = assessor();
    await expect(
      recordAssessment(
        f.deps,
        actor,
        body({ ratings: [{ criterion_code: 'OTHER', rating: 'X' }] }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CRITERIA.STALE' });
  });

  it('refuses when the criteria version is unknown in the staff school', async () => {
    const f = assessor();
    f.prisma.performance_criteria_versions.findFirst.mockResolvedValue(null);
    await expect(recordAssessment(f.deps, actor, body())).rejects.toBeDefined();
    expect(f.prisma.performance_assessments.create).not.toHaveBeenCalled();
  });

  it('a correction of an unknown assessment answers 404', async () => {
    const f = assessor();
    await expect(
      recordAssessment(
        f.deps,
        actor,
        body({ assessment_id: 'a1', expected_version: 1 }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
  });

  it('a correction against a stale version is refused and audited', async () => {
    const f = assessor();
    f.prisma.performance_assessments.findFirst.mockResolvedValue({
      id: 'a1',
      current_version: 2,
    });
    await expect(
      recordAssessment(
        f.deps,
        actor,
        body({ assessment_id: 'a1', expected_version: 1 }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
    expect(auditedTypes(f.audit)[0]).toContain('assessment.correct');
  });

  it('a correction appends version n+1 pointing at the corrected version', async () => {
    const f = assessor();
    f.prisma.performance_assessments.findFirst.mockResolvedValue({
      id: 'a1',
      current_version: 1,
    });
    f.prisma.performance_assessment_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'v1', version: 1 });
    const out = await recordAssessment(
      f.deps,
      actor,
      body({ assessment_id: 'a1', expected_version: 1 }),
    );
    expect(out).toEqual({
      assessment_id: 'a1',
      version: 2,
      corrects_version_id: 'v1',
    });
    expect(
      f.prisma.performance_assessments.updateMany.mock.calls[0][0],
    ).toMatchObject({
      where: { current_version: 1, tenant_id: TENANT },
      data: { current_version: 2 },
    });
  });

  it('a correction losing the CAS is a stale conflict', async () => {
    const f = assessor();
    f.prisma.performance_assessments.findFirst.mockResolvedValue({
      id: 'a1',
      current_version: 1,
    });
    f.prisma.performance_assessments.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      recordAssessment(
        f.deps,
        actor,
        body({ assessment_id: 'a1', expected_version: 1 }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
    expect(
      f.prisma.performance_assessment_versions.create,
    ).not.toHaveBeenCalled();
  });

  it('maps a unique violation on the version key to a stale conflict and rethrows others', async () => {
    const f = assessor();
    f.prisma.performance_assessment_versions.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    await expect(recordAssessment(f.deps, actor, body())).rejects.toMatchObject(
      { code: 'WORK_LEAVE.VERSION.STALE' },
    );
    f.prisma.performance_assessment_versions.create.mockRejectedValueOnce(
      new Error('db down'),
    );
    await expect(recordAssessment(f.deps, actor, body())).rejects.toThrow(
      'db down',
    );
  });
});

describe('readAssessment', () => {
  const assessment = {
    id: 'a1',
    staff_id: STAFF_ID,
    organization_id: ORG,
    purpose: 'DEVELOPMENT',
    current_version: 1,
  };

  it('answers 404 outside the tenant', async () => {
    const f = fakeDeps();
    await expect(readAssessment(f.deps, actor, 'a1')).rejects.toMatchObject({
      code: 'WORK_LEAVE.NOT_FOUND',
    });
  });

  it('lets the subject read without an assessor grant and maps versions, responses and appeals', async () => {
    const f = fakeDeps({ granted: false });
    f.prisma.performance_assessments.findFirst.mockResolvedValue(assessment);
    const at = new Date('2026-03-01');
    f.prisma.performance_assessment_versions.findMany.mockResolvedValue([
      {
        version: 1,
        criteria_version_id: 'c',
        source_refs: [],
        ratings: [],
        reasons: 'r',
        corrects_version_id: null,
        created_at: at,
      },
    ]);
    f.prisma.performance_assessment_responses.findMany.mockResolvedValue([
      { assessment_version: 1, kind: 'COMMENT', body: 'b', created_at: at },
    ]);
    f.prisma.performance_assessment_appeals.findMany.mockResolvedValue([
      { assessment_version: 1, state: 'OPEN', created_at: at },
    ]);
    const out = await readAssessment(f.deps, actor, 'a1');
    expect(out.versions).toEqual([
      {
        version: 1,
        criteria_version_id: 'c',
        source_refs: [],
        ratings: [],
        reasons: 'r',
        corrects_version_id: null,
        recorded_at: at,
      },
    ]);
    expect(out.responses).toEqual([
      { version: 1, kind: 'COMMENT', body: 'b', created_at: at },
    ]);
    expect(out.appeals).toEqual([
      { version: 1, state: 'OPEN', created_at: at },
    ]);
    expect(f.grants.scopeFor).not.toHaveBeenCalled();
  });

  it('a non-subject needs the assessor grant in the assessment school', async () => {
    const f = fakeDeps({ granted: false });
    f.prisma.performance_assessments.findFirst.mockResolvedValue({
      ...assessment,
      staff_id: 'someone-else',
    });
    await expect(readAssessment(f.deps, actor, 'a1')).rejects.toBeDefined();
    expect(
      f.prisma.performance_assessment_versions.findMany,
    ).not.toHaveBeenCalled();
  });

  it('a caller with no staff row falls back to the assessor grant', async () => {
    const f = fakeDeps();
    f.prisma.staff.findFirst.mockResolvedValue(null);
    f.prisma.performance_assessments.findFirst.mockResolvedValue(assessment);
    await expect(readAssessment(f.deps, actor, 'a1')).resolves.toMatchObject({
      id: 'a1',
    });
    expect(f.grants.scopeFor).toHaveBeenCalled();
  });
});
