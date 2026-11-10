import { Prisma } from '@prisma/client';
import { LmsAssignmentResultService } from './lms-assignment-result.service';
import {
  ASSIGNMENT, ATTEMPT, INTENT, ORG, OTHER_ORG, STUDENT, TEACHER, TENANT, VERSION,
  asPrisma, codeOf, journeyPrismaMock, withAssignment, withStaffAssignment,
} from './lms-assignment-journey.spec-helper';

const dto = { intent_id: INTENT, score: '10', action: 'SAVE' as const, baseResultVersion: 0 };

function setup() {
  const prisma = journeyPrismaMock();
  withAssignment(prisma);
  prisma.assignment_attempts.findFirst.mockResolvedValue({
    id: ATTEMPT, assignment_id: ASSIGNMENT, version_id: VERSION, student_id: STUDENT, organization_id: ORG,
  });
  prisma.assignment_versions.findFirst.mockResolvedValue({ max_score: new Prisma.Decimal(20) });
  return { prisma, service: new LmsAssignmentResultService(asPrisma(prisma)) };
}

describe('FR-008 exact capability plus current staff assignment', () => {
  it('a stale or absent staff assignment denies with 404 (no existence leak)', async () => {
    const { prisma, service } = setup();
    expect(await codeOf(service.record(TENANT, TEACHER, ATTEMPT, dto))).toBe('LMS.ASSIGNMENT.NOT_FOUND');
    const where = prisma.class_subjects.findFirst.mock.calls[0][0].where;
    expect(where.OR).toEqual([{ effective_to: null }, { effective_to: { gte: expect.any(Date) } }]);
    expect(where.class_sections.is.classes.is.organization_id).toBe(ORG);
  });

  it('a revoked grant (no capability) denies with 403 even for an assigned teacher', async () => {
    const { prisma, service } = setup();
    withStaffAssignment(prisma);
    expect(await codeOf(service.record(TENANT, TEACHER, ATTEMPT, dto))).toBe('LMS.ASSIGNMENT.CAPABILITY_REQUIRED');
    expect(prisma.assignment_results.create).not.toHaveBeenCalled();
  });

  it('an other-school attempt answers the same 404', async () => {
    const { prisma, service } = setup();
    withStaffAssignment(prisma);
    prisma.assignment_attempts.findFirst.mockResolvedValue({
      id: ATTEMPT, assignment_id: ASSIGNMENT, version_id: VERSION, student_id: STUDENT, organization_id: OTHER_ORG,
    });
    expect(await codeOf(service.record(TENANT, TEACHER, ATTEMPT, dto))).toBe('LMS.ASSIGNMENT.NOT_FOUND');
    expect(await codeOf(service.history(TENANT, TEACHER, ATTEMPT, {}))).toBe('LMS.ASSIGNMENT.NOT_FOUND');
  });

  it('a missing attempt answers 404', async () => {
    const { prisma, service } = setup();
    prisma.assignment_attempts.findFirst.mockResolvedValue(null);
    expect(await codeOf(service.record(TENANT, TEACHER, ATTEMPT, dto))).toBe('LMS.ASSIGNMENT.NOT_FOUND');
  });
});
