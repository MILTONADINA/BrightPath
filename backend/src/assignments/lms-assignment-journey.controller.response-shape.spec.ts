import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { LmsAssignmentJourneyController } from './lms-assignment-journey.controller';
import { LmsAssignmentLatenessReviewService } from './journey/lms-assignment-lateness-review.service';
import { LmsAssignmentPublicationService } from './journey/lms-assignment-publication.service';
import { statusResponseMismatches } from './journey/lms-assignment-journey-shape.spec-helper';
import {
  ASSIGNMENT,
  ATTEMPT,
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
  withScopedAttempt,
  withStaffAssignment,
} from './journey/lms-assignment-journey.spec-helper';

jest.mock('../common/capabilities/lms-assignment-journey.capabilities', () => {
  const actual = jest.requireActual(
    '../common/capabilities/lms-assignment-journey.capabilities',
  );
  return {
    ...actual,
    journeyCapabilitiesForRoles: () =>
      new Set(Object.values(actual.LMS_JOURNEY_CAPABILITY)),
  };
});

/** INV-CONTRACT-023: publication, delivery reads and lateness review publish what their services return. */
const DELIVERY = '00000000-0000-4000-8000-0000000000c1';
const SECOND_DELIVERY = '00000000-0000-4000-8000-0000000000c2';

function setup() {
  const mock = journeyPrismaMock();
  withAssignment(mock);
  withStaffAssignment(mock);
  mock.students.findMany.mockResolvedValue([
    { id: STUDENT, profile_id: LEARNER },
  ]);
  mock.assignment_versions.create.mockResolvedValue({ id: VERSION });
  mock.assignment_publications.create.mockResolvedValue({ id: PUBLICATION });
  return {
    mock,
    service: new LmsAssignmentPublicationService(
      selectHonouringPrisma(asPrisma(mock)),
    ),
  };
}

describe('INV-CONTRACT-023 assignment journey staff responses match their published DTOs', () => {
  it('publish: the new publication (201) and the intent replay (200) share one body shape', async () => {
    const { mock, service } = setup();
    const dto = { intent_id: INTENT, version: 0 };
    const created = await service.publish(TENANT, TEACHER, ASSIGNMENT, dto);
    const stored = mock.assignment_publications.create.mock.calls[0][0].data;
    mock.assignment_publications.findFirst.mockResolvedValue({
      ...stored,
      id: PUBLICATION,
    });
    mock.assignment_versions.findFirst.mockResolvedValue({ version_no: 1 });
    const replayed = await service.publish(TENANT, TEACHER, ASSIGNMENT, dto);
    expect(created.replayed).toBe(false);
    expect(replayed).toEqual({ replayed: true, body: created.body });
    expect([
      ...statusResponseMismatches(
        LmsAssignmentJourneyController,
        'publish',
        201,
        created.body,
      ),
      ...statusResponseMismatches(
        LmsAssignmentJourneyController,
        'publish',
        200,
        replayed.body,
      ),
    ]).toEqual([]);
  });

  it('reviewLateness: the appended REVIEWED fact (201) and its replay (200)', async () => {
    const { mock } = setup();
    withScopedAttempt(mock);
    const open = {
      id: '00000000-0000-4000-8000-0000000000f1',
      fact_version: 1,
      receipt_at: new Date('2026-11-05T08:00:00Z'),
      school_local_receipt: '2026-11-05 10:00',
      version_id: VERSION,
      extension_version: null,
      classification: 'LATE',
      review_state: 'OPEN',
      review_outcome: null,
      reason_code: null,
      decided_by: null,
    };
    mock.assignment_lateness_facts.findFirst.mockResolvedValue(open);
    mock.assignment_lateness_facts.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({
          id: '00000000-0000-4000-8000-0000000000f2',
          ...data,
        }),
    );
    const service = new LmsAssignmentLatenessReviewService(asPrisma(mock));
    const dto = {
      factVersion: 1,
      outcome: 'ACCEPT' as const,
      reasonCode: 'transport-strike',
    };
    const created = await service.review(TENANT, TEACHER, ATTEMPT, dto);
    const stored = mock.assignment_lateness_facts.create.mock.calls[0][0].data;
    mock.assignment_lateness_facts.findFirst.mockResolvedValue(stored);
    const replayed = await service.review(TENANT, TEACHER, ATTEMPT, dto);
    expect(created.replayed).toBe(false);
    expect(replayed).toEqual({ replayed: true, body: created.body });
    expect([
      ...statusResponseMismatches(
        LmsAssignmentJourneyController,
        'reviewLateness',
        201,
        created.body,
      ),
      ...statusResponseMismatches(
        LmsAssignmentJourneyController,
        'reviewLateness',
        200,
        replayed.body,
      ),
    ]).toEqual([]);
  });

  it('deliveries: a page with a cursor and a last page', async () => {
    const { mock, service } = setup();
    mock.assignment_publications.findFirst.mockResolvedValue({
      id: PUBLICATION,
    });
    const delivery = (id: string, channel: string, state: string) => ({
      id,
      tenant_id: TENANT,
      organization_id: ORG,
      publication_id: PUBLICATION,
      recipient_principal_id: LEARNER,
      channel,
      state,
      idempotency_key: `key-${id}`,
      provider_ref: null,
      updated_at: new Date('2026-11-05T08:00:00Z'),
    });
    mock.assignment_deliveries.findMany.mockResolvedValue([
      delivery(DELIVERY, 'IN_APP', 'DELIVERED'),
      delivery(SECOND_DELIVERY, 'SMS', 'FAILED'),
    ]);
    const first = await service.listDeliveries(
      TENANT,
      TEACHER,
      ASSIGNMENT,
      PUBLICATION,
      { limit: 1 },
    );
    const all = await service.listDeliveries(
      TENANT,
      TEACHER,
      ASSIGNMENT,
      PUBLICATION,
      {},
    );
    expect(first.nextCursor).toBe(DELIVERY);
    expect(all.nextCursor).toBeNull();
    expect([
      ...routeResponseMismatches(
        LmsAssignmentJourneyController,
        'deliveries',
        first,
      ),
      ...routeResponseMismatches(
        LmsAssignmentJourneyController,
        'deliveries',
        all,
      ),
    ]).toEqual([]);
  });
});
