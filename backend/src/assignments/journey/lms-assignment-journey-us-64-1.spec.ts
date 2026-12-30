import { LmsAssignmentPublicationService } from './lms-assignment-publication.service';
import {
  ASSIGNMENT,
  INTENT,
  LEARNER,
  ORG,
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

const SECOND_STUDENT = '00000000-0000-4000-8000-0000000000e1';
const SECOND_LEARNER = '00000000-0000-4000-8000-0000000000e2';

function setup() {
  const prisma = journeyPrismaMock();
  withAssignment(prisma);
  withStaffAssignment(prisma);
  prisma.students.findMany.mockResolvedValue([
    { id: STUDENT, profile_id: LEARNER },
    { id: SECOND_STUDENT, profile_id: SECOND_LEARNER },
  ]);
  prisma.assignment_versions.create.mockResolvedValue({ id: VERSION });
  prisma.assignment_publications.create.mockResolvedValue({ id: PUBLICATION });
  return {
    prisma,
    service: new LmsAssignmentPublicationService(asPrisma(prisma)),
  };
}

describe('US-64.1 publish an assignment to a server-derived audience', () => {
  it('snapshots the audience and creates one in-app delivery per recipient atomically', async () => {
    const { prisma, service } = setup();
    const out = await service.publish(TENANT, TEACHER, ASSIGNMENT, {
      intent_id: INTENT,
      version: 0,
    });
    expect(out.body.audienceCount).toBe(2);
    const members =
      prisma.assignment_audience_members.createMany.mock.calls[0][0].data;
    expect(members.map((m: { student_id: string }) => m.student_id)).toEqual([
      STUDENT,
      SECOND_STUDENT,
    ]);
    const deliveries =
      prisma.assignment_deliveries.createMany.mock.calls[0][0].data;
    expect(deliveries).toHaveLength(2);
    expect(deliveries[0]).toMatchObject({
      channel: 'IN_APP',
      organization_id: ORG,
      publication_id: PUBLICATION,
    });
    expect(prisma.lms_assignments.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: ASSIGNMENT, tenant_id: TENANT },
      data: { is_published: true },
    });
  });

  it('a duplicate publish returns the existing publication, not an error or a second one', async () => {
    const { prisma, service } = setup();
    await service.publish(TENANT, TEACHER, ASSIGNMENT, {
      intent_id: INTENT,
      version: 0,
    });
    const stored = prisma.assignment_publications.create.mock.calls[0][0].data;
    prisma.assignment_publications.findFirst.mockResolvedValue({
      id: PUBLICATION,
      version_id: VERSION,
      audience_count: 2,
      effect_digest: stored.effect_digest,
      organization_id: ORG,
      assignment_id: ASSIGNMENT,
    });
    prisma.assignment_versions.findFirst.mockResolvedValue({ version_no: 1 });
    const again = await service.publish(TENANT, TEACHER, ASSIGNMENT, {
      intent_id: INTENT,
      version: 0,
    });
    expect(again).toEqual({
      replayed: true,
      body: { publicationId: PUBLICATION, version: 1, audienceCount: 2 },
    });
    expect(prisma.assignment_publications.create).toHaveBeenCalledTimes(1);
  });

  it('lists per-recipient delivery state with a bounded cursor page', async () => {
    const { prisma, service } = setup();
    prisma.assignment_publications.findFirst.mockResolvedValue({
      id: PUBLICATION,
    });
    prisma.assignment_deliveries.findMany.mockResolvedValue([
      {
        id: 'd1',
        recipient_principal_id: LEARNER,
        channel: 'IN_APP',
        state: 'DELIVERED',
        updated_at: new Date(),
      },
    ]);
    const page = await service.listDeliveries(
      TENANT,
      TEACHER,
      ASSIGNMENT,
      PUBLICATION,
      { limit: 1 },
    );
    expect(page.data[0]).toMatchObject({
      recipientRef: LEARNER,
      state: 'DELIVERED',
    });
    expect(
      prisma.assignment_deliveries.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      publication_id: PUBLICATION,
    });
  });
});
