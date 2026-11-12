import { Controller, Get, Injectable, Logger, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CronSecretGuard } from '../../common/guards/cron-secret.guard';
import {
  AssetJourneyAdmissionGuard,
  ASSET_JOURNEY_OPERATION_KEY,
  isAssetJourneyOperationAdmitted,
} from './asj-admission.guard';
import { AssetJourneyAdvisoriesService } from './asj-advisories.service';

/**
 * FR-009 threshold-evaluation job. Not yet in ASSET_JOURNEY_OPERATIONS (that
 * file belongs to another group; wiring.md asks the integrator to add it). It
 * is not admitted by any signed profile, so FIRST_SCHOOL_PORTAL_V1 denies it.
 */
export const ASSET_ADVISORY_EVALUATE_OPERATION = 'asset.advisory.evaluate';

/** School leaves examined per run (keyset page size and ceiling). */
export const ADVISORY_JOB_SCOPE_PAGE = 100;
export const ADVISORY_JOB_MAX_SCOPES = 1000;
/** Item batches per leaf per run; the next run resumes idempotently. */
export const ADVISORY_JOB_MAX_PASSES_PER_SCOPE = 20;
/** Wall-clock budget under the 300 s function limit (vercel.json). */
export const ADVISORY_JOB_BUDGET_MS = 240_000;

export interface AdvisoryJobScope {
  tenant_id: string;
  organization_id: string;
}

export interface AdvisoryJobResult {
  admitted: boolean;
  scopes: number;
  created: number;
  truncated: boolean;
}

/**
 * Iterates (tenant_id, organization_id) leaves that own active store items.
 * The pair is joined to organizations on the same tenant, so an item whose
 * organization belongs to another tenant is never evaluated. Each leaf is
 * evaluated with both predicates by AssetJourneyAdvisoriesService, which
 * writes only stock_advisories rows keyed by (tenant_id, item_id,
 * source_version) with skipDuplicates: a rerun or overlapping run creates no
 * second advisory for the same source version. No order, commitment,
 * requisition or payment is ever written here.
 */
@Injectable()
export class AssetJourneyAdvisoriesJob {
  private readonly logger = new Logger('AssetJourneyAdvisoriesJob');

  constructor(
    private readonly prisma: PrismaService,
    private readonly advisories: AssetJourneyAdvisoriesService,
  ) {}

  async run(): Promise<AdvisoryJobResult> {
    // Admission before any domain read (defence in depth beside the route
    // guard, for programmatic callers).
    if (!isAssetJourneyOperationAdmitted(ASSET_ADVISORY_EVALUATE_OPERATION)) {
      return { admitted: false, scopes: 0, created: 0, truncated: false };
    }
    const started = Date.now();
    let scopes = 0;
    let created = 0;
    let after: AdvisoryJobScope | null = null;
    while (scopes < ADVISORY_JOB_MAX_SCOPES) {
      const page = await this.scopePage(after);
      for (const scope of page) {
        if (Date.now() - started > ADVISORY_JOB_BUDGET_MS) return this.finish(scopes, created, true);
        created += await this.evaluateScope(scope);
        scopes += 1;
      }
      if (page.length < ADVISORY_JOB_SCOPE_PAGE) return this.finish(scopes, created, false);
      after = page[page.length - 1];
    }
    return this.finish(scopes, created, true);
  }

  /** One leaf, bounded passes, each with explicit tenant and school ids. */
  async evaluateScope(scope: AdvisoryJobScope): Promise<number> {
    let cursor: string | null = null;
    let created = 0;
    for (let pass = 0; pass < ADVISORY_JOB_MAX_PASSES_PER_SCOPE; pass += 1) {
      const out = await this.advisories.evaluateThresholds(scope.tenant_id, scope.organization_id, cursor);
      created += out.created;
      if (!out.nextCursor) break;
      cursor = out.nextCursor;
    }
    return created;
  }

  scopePage(after: AdvisoryJobScope | null): Promise<AdvisoryJobScope[]> {
    const afterTenant = after?.tenant_id ?? null;
    const afterOrg = after?.organization_id ?? null;
    return this.prisma.$queryRaw<AdvisoryJobScope[]>(Prisma.sql`
      SELECT DISTINCT s.tenant_id, s.organization_id
      FROM public.store_items s
      JOIN public.organizations o
        ON o.id = s.organization_id AND o.tenant_id = s.tenant_id
      WHERE s.is_active = true
        AND s.organization_id IS NOT NULL
        AND s.min_stock_level IS NOT NULL
        AND (${afterTenant}::uuid IS NULL
             OR (s.tenant_id, s.organization_id) > (${afterTenant}::uuid, ${afterOrg}::uuid))
      ORDER BY s.tenant_id ASC, s.organization_id ASC
      LIMIT ${ADVISORY_JOB_SCOPE_PAGE}
    `);
  }

  private finish(scopes: number, created: number, truncated: boolean): AdvisoryJobResult {
    // Counts only: no tenant, school or item identifiers in logs.
    this.logger.log(`advisory job scopes=${scopes} created=${created} truncated=${truncated}`);
    return { admitted: true, scopes, created, truncated };
  }
}

/**
 * GET /api/v1/internal/cron/asset-stock-advisories, in the style of the other
 * internal cron endpoints (Vercel Cron, CRON_SECRET bearer). The admission
 * guard answers RELEASE.OPERATION.DISABLED until a signed profile admits the
 * operation; the vercel.json schedule is added only then (see wiring.md).
 */
@ApiExcludeController()
@Controller('internal/cron')
@UseGuards(CronSecretGuard, AssetJourneyAdmissionGuard)
export class AssetJourneyAdvisoriesCronController {
  constructor(private readonly job: AssetJourneyAdvisoriesJob) {}

  @Get('asset-stock-advisories')
  @SetMetadata(ASSET_JOURNEY_OPERATION_KEY, ASSET_ADVISORY_EVALUATE_OPERATION)
  async run(): Promise<{ ok: true } & AdvisoryJobResult> {
    return { ok: true, ...(await this.job.run()) };
  }
}
