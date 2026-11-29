import { Prisma } from '@prisma/client';
import { selectHonouringPrisma } from '../../common/testing/prisma-select.spec-helper';
import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { LmsAssignmentJourneyResultsController } from './lms-assignment-journey-results.controller';
import { LmsAssignmentResultService } from './lms-assignment-result.service';
import { statusResponseMismatches } from './lms-assignment-journey-shape.spec-helper';
import {
  ATTEMPT,
  INTENT,
  ORG,
  RESULT,
  TEACHER,
  TENANT,
  asPrisma,
  journeyPrismaMock,
  withAssignment,
  withScopedAttempt,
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

/** INV-CONTRACT-023: result record and lineage publish what LmsAssignmentResultService returns. */
const NEXT = '00000000-0000-4000-8000-0000000000d2';
const at = new Date('2026-11-06T10:00:00Z');
const resultRow = (over: Record<string, unknown> = {}) => ({
  id: RESULT,
  tenant_id: TENANT,
  organization_id: ORG,
  attempt_id: ATTEMPT,
  result_version: 1,
  score: new Prisma.Decimal('15'),
  feedback: null,
  state: 'DRAFT',
  supersedes_id: null,
  decided_by: TEACHER,
  intent_id: INTENT,
  effect_digest: 'digest',
  delivery_state: 'PENDING',
  delivery_updated_at: null,
  created_at: at,
  ...over,
});

function setup() {
  const mock = journeyPrismaMock();
  withAssignment(mock);
  withStaffAssignment(mock);
  withScopedAttempt(mock, { maxScore: new Prisma.Decimal(20) });
  return {
    mock,
    service: new LmsAssignmentResultService(
      selectHonouringPrisma(asPrisma(mock)),
    ),
  };
}

describe('INV-CONTRACT-023 assignment result responses match their published DTOs', () => {
  it('record: the new version (201) and the intent replay (200) share one body shape', async () => {
    const { mock, service } = setup();
    mock.assignment_results.create.mockResolvedValue(resultRow());
    const dto = {
      intent_id: INTENT,
      score: '15',
      action: 'SAVE' as const,
      baseResultVersion: 0,
    };
    const created = await service.record(TENANT, TEACHER, ATTEMPT, dto);
    const digest = mock.assignment_results.create.mock.calls[0][0].data
      .effect_digest as string;
    mock.assignment_results.findFirst.mockResolvedValue(
      resultRow({ effect_digest: digest }),
    );
    const replayed = await service.record(TENANT, TEACHER, ATTEMPT, dto);
    expect(created.replayed).toBe(false);
    expect(replayed).toEqual({ replayed: true, body: created.body });
    expect([
      ...statusResponseMismatches(
        LmsAssignmentJourneyResultsController,
        'record',
        201,
        created.body,
      ),
      ...statusResponseMismatches(
        LmsAssignmentJourneyResultsController,
        'record',
        200,
        replayed.body,
      ),
    ]).toEqual([]);
  });

  it('history: a superseding and an original version, newest first', async () => {
    const { mock, service } = setup();
    mock.assignment_results.findMany.mockResolvedValue([
      resultRow({
        id: NEXT,
        result_version: 2,
        score: new Prisma.Decimal('18.5'),
        feedback: 'Better',
        state: 'PUBLISHED',
        supersedes_id: RESULT,
        delivery_state: 'DELIVERED',
        delivery_updated_at: at,
      }),
      resultRow(),
    ]);
    const page = await service.history(TENANT, TEACHER, ATTEMPT, {});
    expect(page.data.map((r) => r.score)).toEqual(['18.5', '15']);
    expect(
      routeResponseMismatches(
        LmsAssignmentJourneyResultsController,
        'history',
        page,
      ),
    ).toEqual([]);
  });
});
