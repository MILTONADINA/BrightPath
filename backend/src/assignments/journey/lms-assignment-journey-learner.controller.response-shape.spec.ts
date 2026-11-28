import { Prisma } from '@prisma/client';
import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { selectHonouringPrisma } from '../../common/testing/prisma-select.spec-helper';
import { LmsAssignmentJourneyLearnerController } from './lms-assignment-journey-learner.controller';
import { LmsAssignmentLearnerReadService } from './lms-assignment-learner-read.service';
import { LmsAssignmentResultService } from './lms-assignment-result.service';
import {
  ASSIGNMENT,
  ATTEMPT,
  LEARNER,
  ORG,
  RESULT,
  STUDENT,
  TENANT,
  asPrisma,
  journeyPrismaMock,
  withAssignment,
  withEnrolledLearner,
  type JourneyPrismaMock,
} from './lms-assignment-journey.spec-helper';

/** INV-CONTRACT-023: learner reads publish what their services return. */
const FILE = '00000000-0000-4000-8000-0000000000f1';
const SECOND_ATTEMPT = '00000000-0000-4000-8000-0000000000f2';
const shape = (handler: string, body: unknown) =>
  routeResponseMismatches(
    LmsAssignmentJourneyLearnerController,
    handler,
    body,
  ).map((problem) => `${handler}: ${problem}`);

function learnerWorld(due: Date | null = null) {
  const mock = journeyPrismaMock();
  withAssignment(mock);
  withEnrolledLearner(mock, due);
  return { mock, prisma: selectHonouringPrisma(asPrisma(mock)) };
}

const resultRow = (over: Record<string, unknown> = {}) => ({
  id: RESULT,
  tenant_id: TENANT,
  organization_id: ORG,
  attempt_id: ATTEMPT,
  result_version: 1,
  score: new Prisma.Decimal('15.5'),
  feedback: null,
  state: 'RETURNED',
  supersedes_id: null,
  decided_by: LEARNER,
  intent_id: RESULT,
  effect_digest: 'digest',
  delivery_state: 'DELIVERED',
  delivery_updated_at: null,
  created_at: new Date('2026-11-06T10:00:00Z'),
  ...over,
});

function withAttemptRows(mock: JourneyPrismaMock) {
  mock.lms_assignment_attempts.findMany.mockResolvedValue([
    { id: ATTEMPT, attempt_no: 1, state: 'submitted', student_id: STUDENT },
    { id: SECOND_ATTEMPT, attempt_no: 2, state: 'draft', student_id: STUDENT },
  ]);
}

describe('INV-CONTRACT-023 assignment learner responses match their published DTOs', () => {
  it('publishedVersion: with and without a due instant', async () => {
    const open = learnerWorld();
    const dated = learnerWorld(new Date('2026-11-20T11:00:00Z'));
    const files = { statesFor: jest.fn() };
    const undated = await new LmsAssignmentLearnerReadService(
      open.prisma,
      files,
    ).publishedVersion(TENANT, LEARNER, ASSIGNMENT);
    const due = await new LmsAssignmentLearnerReadService(
      dated.prisma,
      files,
    ).publishedVersion(TENANT, LEARNER, ASSIGNMENT);
    expect(undated.dueAt).toBeNull();
    expect(due.dueAt).toBe('2026-11-20T11:00:00.000Z');
    expect([
      ...shape('publishedVersion', undated),
      ...shape('publishedVersion', due),
    ]).toEqual([]);
  });

  it('myAttempts: a page with a file, a receipt, a reviewed lateness and a cursor; then a bare page', async () => {
    const full = learnerWorld();
    withAttemptRows(full.mock);
    full.mock.lms_submission_receipts.findFirst.mockResolvedValue({
      received_at: new Date('2026-11-05T09:00:00Z'),
      client_captured_at: null,
    });
    full.mock.lms_attempt_versions.findFirst.mockResolvedValue({
      file_id: FILE,
      version_no: 1,
    });
    full.mock.assignment_lateness_facts.findFirst.mockResolvedValue({
      classification: 'LATE',
      fact_version: 2,
    });
    const files = {
      statesFor: jest.fn().mockResolvedValue(new Map([[FILE, 'SCANNING']])),
    };
    const paged = await new LmsAssignmentLearnerReadService(
      full.prisma,
      files,
    ).listMine(TENANT, LEARNER, ASSIGNMENT, { limit: 1 });
    const bare = learnerWorld();
    withAttemptRows(bare.mock);
    const all = await new LmsAssignmentLearnerReadService(
      bare.prisma,
      files,
    ).listMine(TENANT, LEARNER, ASSIGNMENT, {});
    expect(paged.nextCursor).toBe(ATTEMPT);
    expect(paged.data[0]).toMatchObject({ lateness: 'LATE', files: [{}] });
    expect(all.nextCursor).toBeNull();
    expect(all.data.map((a) => a.receiptAt)).toEqual([null, null]);
    expect([
      ...shape('myAttempts', paged),
      ...shape('myAttempts', all),
    ]).toEqual([]);
  });

  it('myResults: a read and an unread released version', async () => {
    const { mock, prisma } = learnerWorld();
    mock.lms_assignment_attempts.findMany.mockResolvedValue([
      { id: ATTEMPT, student_id: STUDENT },
    ]);
    const second = '00000000-0000-4000-8000-0000000000f3';
    mock.assignment_results.findMany.mockResolvedValue([
      resultRow({
        id: second,
        result_version: 2,
        feedback: 'Better',
        state: 'PUBLISHED',
        supersedes_id: RESULT,
        delivery_state: 'PROVIDER_ACCEPTED',
      }),
      resultRow(),
    ]);
    mock.assignment_result_reads.findMany.mockResolvedValue([
      {
        result_id: RESULT,
        read_at: new Date('2026-11-07T10:00:00Z'),
        student_id: STUDENT,
      },
    ]);
    const view = await new LmsAssignmentResultService(prisma).learnerResults(
      TENANT,
      LEARNER,
      ASSIGNMENT,
    );
    expect(view.data.map((r) => r.readAt)).toEqual([
      null,
      '2026-11-07T10:00:00.000Z',
    ]);
    expect(shape('myResults', view)).toEqual([]);
  });
});
