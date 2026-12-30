import { Prisma } from '@prisma/client';
import { recordAssessment } from './work-leave-assessment.helper';
import {
  appealAssessment,
  respondToAssessment,
} from './work-leave-assessment-response.helper';
import {
  actor,
  fakeDeps,
  ORG,
  STAFF_ID,
  SUBJECT_USER,
  uuid,
} from './work-leave-fixture.spec-helper';

const self = { ...actor, actorUserId: SUBJECT_USER };

describe('FR-014 employee inspection, response and appeal; conflicts refuse', () => {
  it('the employee retains a response against an exact version', async () => {
    const f = fakeDeps();
    f.prisma.performance_assessments.findFirst.mockResolvedValue({
      id: uuid(80),
    });
    f.prisma.performance_assessment_versions.findFirst.mockResolvedValue({
      id: uuid(81),
    });
    await respondToAssessment(f.deps, self, uuid(80), {
      intent_id: uuid(1),
      version: 1,
      kind: 'ACCOMMODATION_REQUEST',
      body: 'Need a later slot',
    });
    expect(
      f.prisma.performance_assessment_responses.create.mock.calls[0][0].data,
    ).toMatchObject({
      assessment_version: 1,
      kind: 'ACCOMMODATION_REQUEST',
      staff_id: STAFF_ID,
    });
  });

  it('a second appeal of the same version is refused', async () => {
    const f = fakeDeps();
    f.prisma.performance_assessments.findFirst.mockResolvedValue({
      id: uuid(80),
    });
    f.prisma.performance_assessment_versions.findFirst.mockResolvedValue({
      id: uuid(81),
    });
    f.prisma.$transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'x',
      }),
    );
    await expect(
      appealAssessment(f.deps, self, uuid(80), {
        intent_id: uuid(2),
        version: 1,
        grounds: 'Evidence misread',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.EXISTS' });
  });

  it('a conflicted or unverified assessor is refused', async () => {
    const f = fakeDeps();
    f.prisma.performance_criteria_versions.findFirst.mockResolvedValue({
      id: uuid(70),
      state: 'PUBLISHED',
      purpose: 'DEVELOPMENT',
      permitted_sources: [],
      criteria: [],
    });
    await expect(
      recordAssessment(f.deps, actor, {
        intent_id: uuid(3),
        staff_id: STAFF_ID,
        purpose: 'DEVELOPMENT',
        criteria_version_id: uuid(70),
        source_refs: [],
        ratings: [{ criterion_code: 'X', rating: 'Y' }],
        reasons: 'r',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CONFLICT_OF_INTEREST' });
  });

  it('another school assessment is not found to the employee', async () => {
    const f = fakeDeps();
    f.prisma.performance_assessments.findFirst.mockResolvedValue(null);
    await expect(
      respondToAssessment(f.deps, self, uuid(80), {
        intent_id: uuid(1),
        version: 1,
        kind: 'RESPONSE',
        body: 'x',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    expect(
      f.prisma.performance_assessments.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ organization_id: ORG, staff_id: STAFF_ID });
  });
});
