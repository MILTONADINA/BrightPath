import { LmsAssignmentLearnerReadService } from './lms-assignment-learner-read.service';
import { DisabledJourneyFileStatePort } from './lms-assignment-file-state.port';
import {
  ASSIGNMENT,
  LEARNER,
  ORG,
  OTHER_ORG,
  TENANT,
  VERSION,
  asPrisma,
  codeOf,
  journeyPrismaMock,
  withAssignment,
  withEnrolledLearner,
} from './lms-assignment-journey.spec-helper';

// DC-1 (stage3 merge a39639c17): the learner reads moved from the dropped journey attempt
// service to LmsAssignmentLearnerReadService; attempts are written only by feature 65.
function service(prisma: ReturnType<typeof journeyPrismaMock>) {
  return new LmsAssignmentLearnerReadService(
    asPrisma(prisma),
    new DisabledJourneyFileStatePort(),
  );
}

describe('FR-004 learner reads only the exact published version of their audience', () => {
  it('returns the exact published version for an enrolled audience member', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withEnrolledLearner(prisma);
    const view = await service(prisma).publishedVersion(
      TENANT,
      LEARNER,
      ASSIGNMENT,
    );
    expect(view).toMatchObject({
      versionId: VERSION,
      versionNo: 1,
      maxScore: '20',
    });
    expect(prisma.students.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      profile_id: LEARNER,
    });
  });

  it('answers 404 to a learner outside the audience snapshot', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withEnrolledLearner(prisma);
    prisma.assignment_audience_members.findFirst.mockResolvedValue(null);
    expect(
      await codeOf(
        service(prisma).publishedVersion(TENANT, LEARNER, ASSIGNMENT),
      ),
    ).toBe('LMS.ASSIGNMENT.NOT_FOUND');
  });

  it('answers 404 to a caller not currently enrolled in the leaf', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma, { org: OTHER_ORG });
    expect(
      await codeOf(
        service(prisma).publishedVersion(TENANT, LEARNER, ASSIGNMENT),
      ),
    ).toBe('LMS.ASSIGNMENT.NOT_FOUND');
    expect(
      prisma.students.findFirst.mock.calls[0][0].where.organization_id,
    ).toBe(OTHER_ORG);
  });

  it('answers 404 for an unpublished or foreign-tenant assignment', async () => {
    const prisma = journeyPrismaMock();
    expect(
      await codeOf(
        service(prisma).publishedVersion(TENANT, LEARNER, ASSIGNMENT),
      ),
    ).toBe('LMS.ASSIGNMENT.NOT_FOUND');
    withAssignment(prisma);
    prisma.students.findFirst.mockResolvedValue({ id: 's' });
    expect(
      await codeOf(
        service(prisma).publishedVersion(TENANT, LEARNER, ASSIGNMENT),
      ),
    ).toBe('LMS.ASSIGNMENT.NOT_FOUND');
  });
});
