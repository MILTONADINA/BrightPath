import { Prisma } from '@prisma/client';
import { LmsAssignmentPublicationService } from './lms-assignment-publication.service';
import { LmsAssignmentJourneyPublishDto } from '../dto/lms-assignment-journey.dto';
import {
  ASSIGNMENT,
  INTENT,
  ORG,
  TEACHER,
  TENANT,
  STUDENT,
  LEARNER,
  VERSION,
  PUBLICATION,
  asPrisma,
  codeOf,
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

describe('FR-001 immutable version and server-derived audience', () => {
  function setup() {
    const prisma = journeyPrismaMock();
    withAssignment(prisma);
    withStaffAssignment(prisma);
    prisma.students.findMany.mockResolvedValue([
      { id: STUDENT, profile_id: LEARNER },
    ]);
    prisma.assignment_versions.create.mockResolvedValue({ id: VERSION });
    prisma.assignment_publications.create.mockResolvedValue({
      id: PUBLICATION,
    });
    return {
      prisma,
      service: new LmsAssignmentPublicationService(asPrisma(prisma)),
    };
  }

  it('accepts no recipient or audience field from the client', () => {
    const dto = Object.assign(new LmsAssignmentJourneyPublishDto(), {
      intent_id: INTENT,
      version: 0,
    });
    expect(Object.keys(dto).sort()).toEqual(['intent_id', 'version']);
  });

  it('creates version 1 from the assignment and the roster-derived audience', async () => {
    const { prisma, service } = setup();
    const out = await service.publish(TENANT, TEACHER, ASSIGNMENT, {
      intent_id: INTENT,
      version: 0,
    });
    expect(out).toEqual({
      replayed: false,
      body: { publicationId: PUBLICATION, version: 1, audienceCount: 1 },
    });
    const version = prisma.assignment_versions.create.mock.calls[0][0].data;
    expect(version).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      version_no: 1,
      title: 'Essay',
    });
    expect(version.max_score).toEqual(new Prisma.Decimal(20));
    expect(version.payload_hash).toMatch(/^[0-9a-f]{64}$/);
    const roster = prisma.students.findMany.mock.calls[0][0].where;
    expect(roster).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      deleted_at: null,
    });
  });

  it('refuses a stale base version with 409', async () => {
    const { prisma, service } = setup();
    prisma.assignment_versions.findFirst.mockResolvedValue({ version_no: 2 });
    expect(
      await codeOf(
        service.publish(TENANT, TEACHER, ASSIGNMENT, {
          intent_id: INTENT,
          version: 1,
        }),
      ),
    ).toBe('LMS.ASSIGNMENT.STALE_VERSION');
  });

  it('refuses an empty audience with 422 and writes nothing', async () => {
    const { prisma, service } = setup();
    prisma.students.findMany.mockResolvedValue([]);
    expect(
      await codeOf(
        service.publish(TENANT, TEACHER, ASSIGNMENT, {
          intent_id: INTENT,
          version: 0,
        }),
      ),
    ).toBe('LMS.ASSIGNMENT.AUDIENCE_EMPTY');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses an assignment without a positive maximum', async () => {
    const { prisma, service } = setup();
    withAssignment(prisma, { max_score: null });
    expect(
      await codeOf(
        service.publish(TENANT, TEACHER, ASSIGNMENT, {
          intent_id: INTENT,
          version: 0,
        }),
      ),
    ).toBe('LMS.ASSIGNMENT.SCORE_OUT_OF_RANGE');
  });
});
