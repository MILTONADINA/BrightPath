import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../../common/validation/brightpath-validation.pipe';
import {
  featureDtoFindings,
  moduleControllers,
  pipeRefusal,
} from '../../common/testing/feature-route-dto-census.spec-helper';
import {
  keysetTable,
  listHandlers,
  proveListPaging,
  seededId,
  vocabularyFindings,
  type ListDriver,
} from '../../common/testing/feature-list-proof.spec-helper';
import { FinanceAdjustmentsModule } from '../finance-adjustments.module';
import { FinanceAdjustmentsCorrectionListQueryDto } from '../dto/finance-adjustments-correction.dto';
import { FinanceAdjustmentsReportQueryDto } from '../dto/finance-adjustments-report.dto';
import { FinanceCorrectionsReadService } from '../finance-corrections-read.service';
import { FinanceReportsService } from '../finance-reports.service';
import { correctionRow } from './correction-fixtures';
import { AidSponsorCreditsService } from '../aid-sponsor-credits.service';
import { FinanceAdjustmentsSponsorCreditQueryDto } from '../dto/finance-adjustments-sponsor-credit.dto';
import { AWARD, L, REL, SPONSOR } from './sponsor-credit-fixtures';
import {
  prismaMock,
  principal,
  SCHOOL,
  settlementRow,
  TENANT,
} from './row-fixtures';

/**
 * Feature 18 FR-002 (BP-GLOBAL-AC-002), proven over the LIVE route metadata of
 * every controller FinanceAdjustmentsModule registers: each body, query and
 * path input is a bounded class-validator DTO (or a piped UUID), the strict
 * global pipe refuses an unknown field of every reachable DTO before any
 * handler runs and never echoes the rejected value, every enumerated input
 * is a closed IsIn/IsEnum vocabulary the real pipe enforces, and every list
 * route is DRIVEN through its real service over cap+1 rows: at most 100 per
 * page, completeness truthful at 99, 100 and 101 rows.
 */
const asCursor = (c: string | number | undefined) =>
  typeof c === 'string' ? c : undefined;

const corrections: ListDriver = async (total, limit, cursor) => {
  const rows = Array.from({ length: total }, (_, i) =>
    correctionRow({ id: seededId(i) }),
  );
  const table = keysetTable(rows, 'id');
  const reads = new FinanceCorrectionsReadService({
    ledger_corrections: { findMany: table.findMany },
  } as never);
  const page = await reads.list(
    principal(),
    Object.assign(new FinanceAdjustmentsCorrectionListQueryDto(), {
      limit,
      after: asCursor(cursor),
    }),
  );
  // COMPLETE only when next_cursor is null (finance-adjustments-correction.dto.ts).
  expect(page.completeness).toBe(
    page.next_cursor === null ? 'COMPLETE' : 'INCOMPLETE',
  );
  return {
    ids: page.items.map((i) => i.id),
    hasMore: page.next_cursor !== null,
    nextCursor: page.next_cursor,
    takes: table.takes,
  };
};

const report: ListDriver = async (total, limit, cursor) => {
  const rows = Array.from({ length: total }, (_, i) =>
    settlementRow({ id: seededId(i) }),
  );
  const table = keysetTable(rows, 'id');
  const prisma = prismaMock();
  prisma.ledger_settlements.findMany = table.findMany;
  const page = await new FinanceReportsService(prisma as never).view(
    principal(),
    'collections',
    Object.assign(new FinanceAdjustmentsReportQueryDto(), {
      as_of: '2026-11-20T00:00:00.000Z',
      limit,
      after: asCursor(cursor),
    }),
  );
  expect(page.completeness).toBe('COMPLETE');
  return {
    ids: page.rows.map((r) => r.settlement_id),
    hasMore: page.next_cursor !== null,
    nextCursor: page.next_cursor,
    takes: table.takes,
  };
};

// The sponsor read (FR-016) over one live sponsor link: every credit row is
// in scope, so paging and completeness are the service's own.
const sponsorCredits: ListDriver = async (total, limit, cursor) => {
  const rows = Array.from({ length: total }, (_, i) => ({
    id: seededId(i),
    decision_id: AWARD.sponsored,
    amount_minor: BigInt(1000 + i),
    currency: 'KES',
    created_at: new Date('2026-11-20T00:00:00.000Z'),
    decision: { created_at: new Date('2026-11-19T00:00:00.000Z') },
  }));
  const table = keysetTable(rows, 'id');
  const link = {
    id: REL.sponsored,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    learner_id: L.sponsored,
    party_type: 'principal',
    party_id: SPONSOR,
    purpose: 'sponsor',
    state: 'active',
    effective_from: new Date('2026-01-01T00:00:00.000Z'),
    effective_to: null,
  };
  const prisma = {
    learner_relationships: { findMany: jest.fn().mockResolvedValue([link]) },
    aid_credits: { findMany: table.findMany },
    audit_logs: { createMany: jest.fn().mockResolvedValue({ count: 0 }) },
  };
  const page = await new AidSponsorCreditsService(prisma as never).list(
    principal({ actorId: SPONSOR }),
    Object.assign(new FinanceAdjustmentsSponsorCreditQueryDto(), {
      limit,
      after: asCursor(cursor),
    }),
  );
  expect(page.completeness).toBe('COMPLETE');
  return {
    ids: page.items.map((i) => i.credit_id),
    hasMore: page.next_cursor !== null,
    nextCursor: page.next_cursor,
    takes: table.takes,
  };
};

const DRIVEN: Record<string, ListDriver> = {
  'AidSponsorCreditsController.list': sponsorCredits,
  'FinanceCorrectionsController.list': corrections,
  'FinanceLedgerReportsController.view': report,
};

describe('feature 18 BP-GLOBAL-AC-002 FR-002 finance-adjustments endpoint inputs', () => {
  it('feature 18 BP-GLOBAL-AC-002 FR-002: every finance-adjustments endpoint takes a bounded whitelisted DTO or piped id, unknown fields are refused before the handler without echo, enumerated inputs are closed IsIn/IsEnum vocabularies refused out of vocabulary by the real pipe, and every list is driven through its real service: capped at 100 with truthful completeness', async () => {
    expect(BRIGHTPATH_VALIDATION_PIPE_OPTIONS).toMatchObject({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const controllers = moduleControllers(FinanceAdjustmentsModule);
    expect(controllers.length).toBe(8);
    const { findings, routes, dtos } = await featureDtoFindings(controllers);
    expect(routes.length).toBe(29);
    expect(dtos.size).toBeGreaterThanOrEqual(20);
    expect(findings).toEqual([]);

    // The census can fail: an over-cap page is refused on its limit field.
    const refusal = await pipeRefusal(
      FinanceAdjustmentsCorrectionListQueryDto,
      'query',
      { limit: '101' },
    );
    expect(JSON.stringify(refusal?.getResponse())).toContain('"path":"limit"');

    // Every list handler of the module is driven; none is skipped silently.
    expect(listHandlers(controllers)).toEqual(Object.keys(DRIVEN).sort());
    for (const [name, drive] of Object.entries(DRIVEN))
      await proveListPaging(name, drive);

    // Every enumerated input is a closed vocabulary the real pipe enforces.
    const vocabulary = await vocabularyFindings(routes);
    expect(vocabulary.findings).toEqual([]);
    expect(vocabulary.probed).toEqual([
      'FinanceAdjustmentsAidAppealDecisionDto.outcome',
      'FinanceAdjustmentsAidCreditDto.currency',
      'FinanceAdjustmentsAidDecisionDto.outcome',
      'FinanceAdjustmentsAidPolicyDto.currency',
      'FinanceAdjustmentsCorrectionListQueryDto.status',
      'FinanceAdjustmentsCreateReferralDto.purpose',
      'FinanceAdjustmentsDecideCorrectionDto.decision',
      'FinanceAdjustmentsGenerateExportDto.irreversible_disclosure_acknowledged',
      'FinanceAdjustmentsGenerateExportDto.kind',
      'FinanceAdjustmentsPrepareApprovalPolicyDto.currency',
      'FinanceAdjustmentsPrepareCollectionPolicyDto.action_kind',
      'FinanceAdjustmentsPrepareCorrectionDto.currency',
      'FinanceAdjustmentsPrepareCorrectionDto.kind',
      'FinanceAdjustmentsProposePlanDto.currency',
      'FinanceAdjustmentsRecordSettlementDto.currency',
      'FinanceAdjustmentsRecordSettlementDto.kind',
      'FinanceAdjustmentsRecordSettlementDto.reference_namespace',
      'FinanceAdjustmentsReportKindParamDto.kind',
    ]);
  });
});
