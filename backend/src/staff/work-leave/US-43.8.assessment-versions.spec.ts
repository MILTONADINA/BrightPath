import { recordAssessment } from './work-leave-assessment.helper';
import { requestDigest } from './work-leave-access.helper';
import {
  actor,
  fakeDeps,
  ORG,
  STAFF_ID,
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
const body = (over: Record<string, unknown> = {}) => ({
  intent_id: uuid(1),
  staff_id: STAFF_ID,
  purpose: 'DEVELOPMENT',
  criteria_version_id: uuid(70),
  source_refs: [{ kind: 'LESSON_OBSERVATION', ref: 'OBS-1', version: '3' }],
  ratings: [{ criterion_code: 'PLANNING', rating: 'SECURE' }],
  reasons: 'Reasoned',
  ...over,
});

function assessor() {
  const f = fakeDeps({
    ports: { conflicts: { isConflicted: async () => false } },
  });
  f.prisma.performance_criteria_versions.findFirst.mockImplementation(
    async (a: { where: { id?: string } }) =>
      a.where.id ? criteria : { id: uuid(70) },
  );
  return f;
}

describe('US-43.8 assessments keep exact criteria, one version on replay and linked corrections', () => {
  it('replay of the same intent returns the stored version without a second write', async () => {
    const f = assessor();
    const b = body();
    f.prisma.performance_assessment_versions.findFirst.mockResolvedValue({
      assessment_id: uuid(80),
      version: 1,
      corrects_version_id: null,
      request_digest: requestDigest(b),
    });
    const out = await recordAssessment(f.deps, actor, b);
    expect(out).toEqual({
      assessment_id: uuid(80),
      version: 1,
      corrects_version_id: null,
    });
    expect(
      f.prisma.performance_assessment_versions.create,
    ).not.toHaveBeenCalled();
  });

  it('a correction links the prior version; a concurrent correction is a reviewable conflict', async () => {
    const f = assessor();
    f.prisma.performance_assessments.findFirst.mockResolvedValue({
      id: uuid(80),
      current_version: 1,
    });
    f.prisma.performance_assessment_versions.findFirst.mockImplementation(
      async (a: { where: { intent_id?: string } }) =>
        a.where.intent_id ? null : { id: uuid(81), version: 1 },
    );
    const out = await recordAssessment(
      f.deps,
      actor,
      body({
        intent_id: uuid(2),
        assessment_id: uuid(80),
        expected_version: 1,
      }),
    );
    expect(out).toMatchObject({ version: 2, corrects_version_id: uuid(81) });
    await expect(
      recordAssessment(
        f.deps,
        actor,
        body({
          intent_id: uuid(3),
          assessment_id: uuid(80),
          expected_version: 0 + 2,
        }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
  });

  it('stale criteria are refused', async () => {
    const f = fakeDeps({
      ports: { conflicts: { isConflicted: async () => false } },
    });
    f.prisma.performance_criteria_versions.findFirst.mockImplementation(
      async (a: { where: { id?: string } }) =>
        a.where.id ? criteria : { id: uuid(71) },
    );
    await expect(recordAssessment(f.deps, actor, body())).rejects.toMatchObject(
      { code: 'WORK_LEAVE.CRITERIA.STALE' },
    );
  });
});
