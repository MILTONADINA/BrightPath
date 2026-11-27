import { recordAssessment } from './work-leave-assessment.helper';
import {
  actor,
  fakeDeps,
  ORG,
  STAFF_ID,
  uuid,
  writtenModels,
} from './work-leave-fixture.spec-helper';

const criteria = {
  id: uuid(70),
  state: 'PUBLISHED',
  purpose: 'DEVELOPMENT',
  organization_id: ORG,
  permitted_sources: ['LESSON_OBSERVATION'],
  criteria: [{ code: 'PLANNING', description: 'Plans lessons' }],
};
const body = (over: Record<string, unknown> = {}) => ({
  intent_id: uuid(1),
  staff_id: STAFF_ID,
  purpose: 'DEVELOPMENT',
  criteria_version_id: uuid(70),
  source_refs: [{ kind: 'LESSON_OBSERVATION', ref: 'OBS-1', version: '1' }],
  ratings: [{ criterion_code: 'PLANNING', rating: 'DEVELOPING' }],
  reasons: 'Observed twice',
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

describe('FR-013 an assessment is a versioned record that cannot decide pay or discipline', () => {
  it('writes only performance tables', async () => {
    const f = assessor();
    await recordAssessment(f.deps, actor, body());
    expect(writtenModels(f.prisma).sort()).toEqual([
      'performance_assessment_versions',
      'performance_assessments',
    ]);
  });

  it('a body naming a pay or discipline effect is refused', async () => {
    const f = assessor();
    await expect(
      recordAssessment(f.deps, actor, { ...body(), pay: 'reduce' } as never),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.EFFECT.FORBIDDEN' });
  });

  it('an absence or health source not declared by the criteria is refused', async () => {
    const f = assessor();
    await expect(
      recordAssessment(
        f.deps,
        actor,
        body({ source_refs: [{ kind: 'ABSENCE', ref: 'A-1', version: '1' }] }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CRITERIA.STALE' });
  });
});
