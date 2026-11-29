import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../../common/validation/brightpath-validation.pipe';
import {
  featureDtoFindings,
  moduleControllers,
} from '../../common/testing/feature-route-dto-census.spec-helper';
import {
  keysetTable,
  listHandlers,
  proveListPaging,
  seededId,
  vocabularyFindings,
  type ListDriver,
  type PageView,
} from '../../common/testing/feature-list-proof.spec-helper';
import { LearnerMembershipModule } from '../learner-membership.module';
import { ProgressionReadService } from '../progression-read.service';
import { ProgressionBatchService } from '../progression-batch.service';
import { listSagas } from '../transfer-saga-stages.helper';
import {
  LearnerMembershipDecisionListQueryDto,
  LearnerMembershipPageQueryDto,
} from '../dto/learner-membership.dto';
import { LearnerMembershipTransferListQueryDto } from '../dto/learner-membership-transfer.dto';

/**
 * Feature 22 FR-002 (BP-GLOBAL-AC-002), proven over the LIVE route metadata of
 * every controller LearnerMembershipModule registers (decisions, corrections,
 * re-entries, batches, transfers, history): each input is a bounded
 * class-validator DTO or a piped UUID, the strict global pipe refuses an
 * unknown field of every reachable DTO before any handler runs and never
 * echoes it, every enumerated input is a closed IsIn/IsEnum vocabulary the
 * real pipe enforces, and every list route is DRIVEN through its real service
 * over cap+1 rows: at most 100 per page even for an unvalidated oversize
 * limit, completeness truthful at 99, 100 and 101 rows.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const LEARNER = '44444444-4444-4444-8444-444444444444';
const scope = {
  tenantId: TENANT,
  organizationId: SCHOOL,
  actorId: ACTOR,
  capability: 'progression.read',
};
const scopes = {
  resolve: jest.fn().mockResolvedValue(scope),
  resolveAny: jest.fn().mockResolvedValue(scope),
  holdsInLeaf: jest.fn().mockResolvedValue(false),
};

const asString = (c: string | number | undefined) =>
  typeof c === 'string' ? c : undefined;
const at = new Date('2026-11-10T08:00:00.000Z');
const decisionRow = (i: number) => ({
  id: seededId(i),
  organization_id: SCHOOL,
  learner_id: LEARNER,
  kind: 'promote',
  status: 'effective',
  policy_version_id: seededId(0),
  evidence_snapshot_ref: 'ev',
  effective_from: at,
  target_cohort_id: null,
  source_membership_id: null,
  result_membership_id: null,
  notice_ref: null,
  appeal_ref: null,
  reason: 'r',
  decided_by: ACTOR,
  intent_id: seededId(0),
  request_digest: 'x',
  created_at: at,
});
const pageView = (
  list: Array<{ id: string }>,
  page: { next_cursor: string | null; complete: boolean },
  takes: number[],
): PageView => {
  expect(page.complete).toBe(page.next_cursor === null);
  return {
    ids: list.map((d) => d.id),
    hasMore: !page.complete,
    nextCursor: page.next_cursor,
    takes,
  };
};

const decisions: ListDriver = async (total, limit, cursor) => {
  const table = keysetTable(
    Array.from({ length: total }, (_, i) => decisionRow(i)),
    'id',
  );
  const reads = new ProgressionReadService(
    { progression_decisions: { findMany: table.findMany } } as never,
    scopes as never,
  );
  const page = await reads.listDecisions(
    TENANT,
    ACTOR,
    Object.assign(new LearnerMembershipDecisionListQueryDto(), {
      limit,
      cursor: asString(cursor),
    }),
  );
  return pageView(page.data, page, table.takes);
};

/** The history read: memberships, decisions and corrections, each bounded. */
function historyReads(
  total: number,
  memberships = 0,
  corrections = 0,
): { reads: ProgressionReadService; takes: number[] } {
  const table = keysetTable(
    Array.from({ length: total }, (_, i) => decisionRow(i)),
    'id',
  );
  const sub = (n: number, row: (i: number) => object) =>
    jest.fn().mockResolvedValue(Array.from({ length: n }, (_, i) => row(i)));
  const prisma = {
    students: { findFirst: jest.fn().mockResolvedValue({ id: LEARNER }) },
    learner_memberships: {
      findMany: sub(memberships, (i) => ({
        id: seededId(i),
        effective_from: at,
        effective_to: null,
      })),
    },
    progression_decisions: { findMany: table.findMany },
    progression_decision_corrections: {
      findMany: sub(corrections, (i) => ({ id: seededId(i), created_at: at })),
    },
  };
  return {
    reads: new ProgressionReadService(prisma as never, scopes as never),
    takes: table.takes,
  };
}

const history: ListDriver = async (total, limit, cursor) => {
  const { reads, takes } = historyReads(total);
  const page = await reads.history(
    TENANT,
    ACTOR,
    LEARNER,
    Object.assign(new LearnerMembershipPageQueryDto(), {
      limit,
      cursor: asString(cursor),
    }),
  );
  return pageView(page.decisions, page, takes);
};

const batches: ListDriver = async (total, limit, cursor) => {
  const table = keysetTable(
    Array.from({ length: total }, (_, i) => ({
      id: seededId(i),
      status: 'complete',
      item_count: 1,
      created_at: at,
    })),
    'id',
  );
  const page = await new ProgressionBatchService(
    { progression_batches: { findMany: table.findMany } } as never,
    scopes as never,
  ).list(
    TENANT,
    ACTOR,
    Object.assign(new LearnerMembershipPageQueryDto(), {
      limit,
      cursor: asString(cursor),
    }),
  );
  return pageView(page.data, page, table.takes);
};

const transfers: ListDriver = async (total, limit, cursor) => {
  const table = keysetTable(
    Array.from({ length: total }, (_, i) => ({
      id: seededId(i),
      direction: 'in',
      state: 'requested',
      learner_id: null,
      counterpart_ref: 'ext',
      created_at: at,
    })),
    'id',
  );
  const page = await listSagas(
    { transfer_sagas: { findMany: table.findMany } } as never,
    scope as never,
    Object.assign(new LearnerMembershipTransferListQueryDto(), {
      limit,
      cursor: asString(cursor),
    }),
  );
  return pageView(page.data, page, table.takes);
};

const DRIVEN: Record<string, ListDriver> = {
  'ProgressionDecisionsController.list': decisions,
  'ProgressionDecisionsController.history': history,
  'ProgressionBatchesController.list': batches,
  'TransfersController.list': transfers,
};

describe('feature 22 BP-GLOBAL-AC-002 FR-002 learner-membership endpoint inputs', () => {
  it('feature 22 BP-GLOBAL-AC-002 FR-002: every learner-membership endpoint takes a bounded whitelisted DTO or piped id, unknown fields are refused before the handler without echo, enumerated inputs are closed IsIn/IsEnum vocabularies refused out of vocabulary by the real pipe, and every list is driven through its real service: capped at 100 with truthful completeness', async () => {
    expect(BRIGHTPATH_VALIDATION_PIPE_OPTIONS).toMatchObject({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const controllers = moduleControllers(LearnerMembershipModule);
    expect(controllers.length).toBe(3);
    const { findings, routes, dtos } = await featureDtoFindings(controllers);
    expect(routes.length).toBe(18);
    expect(dtos.size).toBeGreaterThanOrEqual(18);
    expect(findings).toEqual([]);

    // Every list handler of the module is driven; none is skipped silently.
    expect(listHandlers(controllers)).toEqual(Object.keys(DRIVEN).sort());
    for (const [name, drive] of Object.entries(DRIVEN))
      await proveListPaging(name, drive);

    // The history read also carries two bounded sub-lists with their own
    // declared completeness, truthful at exactly 100 and at 101.
    for (const [count, complete] of [
      [100, true],
      [101, false],
    ] as const) {
      const { reads } = historyReads(1, count, count);
      const view = await reads.history(
        TENANT,
        ACTOR,
        LEARNER,
        Object.assign(new LearnerMembershipPageQueryDto(), { limit: 100 }),
      );
      expect(view.memberships).toHaveLength(100);
      expect(view.memberships_complete).toBe(complete);
      expect(view.corrections).toHaveLength(100);
      expect(view.corrections_complete).toBe(complete);
    }

    // Every enumerated input is a closed vocabulary the real pipe enforces.
    const vocabulary = await vocabularyFindings(routes);
    expect(vocabulary.findings).toEqual([]);
    expect(vocabulary.probed).toEqual([
      'LearnerMembershipCorrectionDto.kind',
      'LearnerMembershipCorrectionDto.outcome',
      'LearnerMembershipDecisionDto.apply_mode',
      'LearnerMembershipDecisionDto.kind',
      'LearnerMembershipDecisionListQueryDto.kind',
      'LearnerMembershipDecisionListQueryDto.status',
      'LearnerMembershipEvidenceComponentDto.state',
      'LearnerMembershipTransferCompensationDto.reason_class',
      'LearnerMembershipTransferDecisionDto.decision',
      'LearnerMembershipTransferExportDto.irreversible_download_acknowledged',
      'LearnerMembershipTransferHandoverDto.step',
      'LearnerMembershipTransferListQueryDto.direction',
      'LearnerMembershipTransferListQueryDto.state',
      'LearnerMembershipTransferOpenDto.direction',
    ]);
  });
});
