import { LmsAssignmentPublicationService } from './lms-assignment-publication.service';
import {
  ASSIGNMENT,
  INTENT,
  LEARNER,
  PUBLICATION,
  STUDENT,
  TEACHER,
  TENANT,
  VERSION,
  asPrisma,
  journeyPrismaMock,
  withAssignment,
  withStaffAssignment,
} from './lms-assignment-journey.spec-helper';

jest.mock(
  '../../common/capabilities/lms-assignment-journey.capabilities',
  () => {
    const actual = jest.requireActual(
      '../../common/capabilities/lms-assignment-journey.capabilities',
    );
    return {
      ...actual,
      journeyCapabilitiesForRoles: () =>
        new Set(Object.values(actual.LMS_JOURNEY_CAPABILITY)),
    };
  },
);

describe('FR-002 publication and in-app deliveries commit in one transaction', () => {
  it('writes version, publication, audience and deliveries only through the transaction client', async () => {
    const prisma = journeyPrismaMock();
    const tx = journeyPrismaMock();
    withAssignment(prisma);
    withStaffAssignment(prisma);
    prisma.students.findMany.mockResolvedValue([
      { id: STUDENT, profile_id: LEARNER },
    ]);
    tx.assignment_versions.create.mockResolvedValue({ id: VERSION });
    tx.assignment_publications.create.mockResolvedValue({ id: PUBLICATION });
    prisma.$transaction.mockImplementation((fn: (c: unknown) => unknown) =>
      fn(tx),
    );
    await new LmsAssignmentPublicationService(asPrisma(prisma)).publish(
      TENANT,
      TEACHER,
      ASSIGNMENT,
      {
        intent_id: INTENT,
        version: 0,
      },
    );
    for (const model of [
      'assignment_versions',
      'assignment_publications',
    ] as const) {
      expect(tx[model].create).toHaveBeenCalledTimes(1);
      expect(prisma[model].create).not.toHaveBeenCalled();
    }
    expect(tx.assignment_audience_members.createMany).toHaveBeenCalledTimes(1);
    expect(tx.assignment_deliveries.createMany).toHaveBeenCalledTimes(1);
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
  });

  it('a rollback before commit leaves no dispatchable delivery and no external effect', async () => {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withStaffAssignment(prisma);
    prisma.students.findMany.mockResolvedValue([
      { id: STUDENT, profile_id: LEARNER },
    ]);
    prisma.$transaction.mockRejectedValue(new Error('forced rollback'));
    await expect(
      new LmsAssignmentPublicationService(asPrisma(prisma)).publish(
        TENANT,
        TEACHER,
        ASSIGNMENT,
        {
          intent_id: INTENT,
          version: 0,
        },
      ),
    ).rejects.toThrow('forced rollback');
    expect(prisma.assignment_deliveries.createMany).not.toHaveBeenCalled();
    expect(prisma.assignment_publications.create).not.toHaveBeenCalled();
  });
});
