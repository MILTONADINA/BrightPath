import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  AlumniOutcomesContext,
  boundedLimit,
  leafWhere,
} from './alumni-outcomes-scope.helper';
import {
  ALUMNI_RELEASE_CLAIMS,
  evaluateReleaseClaim,
  JourneyEvidence,
  JourneyMode,
  selectJourneyMode,
} from './alumni-journey-claims.helper';
import type { AlumniOutcomesChapterListQueryDto as PageQuery } from './dto/alumni-outcomes-geography.dto';
import { GovernedAlumniEvidenceService } from './governed-evidence/governed-alumni-evidence.service';

/**
 * Reviewer view of journey evidence records (FR-007 / FR-013): each row
 * shows its effective mode (an inadmissible cache collapses to
 * CONNECTED_ONLY) and, for the page, which release claims the records
 * support. A claim is evaluated over the records, never over appearances.
 */
@Injectable()
export class AlumniJourneysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly evidence: GovernedAlumniEvidenceService,
  ) {}

  async list(ctx: AlumniOutcomesContext, query: PageQuery) {
    const limit = boundedLimit(query.limit);
    // Paged over the rows in force only, so superseded or expired records
    // neither appear nor move the cursor.
    const inForce = await this.evidence.listInForce(ctx, 'JOURNEY');
    const rows = await this.prisma.alumni_journey_evidence.findMany({
      where: {
        ...leafWhere(ctx),
        id: {
          in: inForce.map((version) => version.submission_id),
          ...(query.after && { gt: query.after }),
        },
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const evidence: JourneyEvidence[] = page.map((r) => ({
      journey: r.journey,
      surface: r.surface,
      mode: r.mode as JourneyMode,
      admitted_in_profile: r.admitted_in_profile,
      provider_evidence_refs: r.provider_evidence_refs,
      merchant_evidence_ref: r.merchant_evidence_ref,
      consent_evidence_ref: r.consent_evidence_ref,
      privacy_evidence_ref: r.privacy_evidence_ref,
      recovery_evidence_ref: r.recovery_evidence_ref,
      cache_max_age_seconds: r.cache_max_age_seconds,
      cache_signature_ref: r.cache_signature_ref,
    }));
    return {
      data: page.map((r, i) => ({
        id: r.id,
        journey: r.journey,
        surface: r.surface,
        declared_mode: r.mode,
        effective_mode: selectJourneyMode(evidence[i]),
        admitted_in_profile: r.admitted_in_profile,
        provider_evidence_count: r.provider_evidence_refs.length,
      })),
      claims_on_page: ALUMNI_RELEASE_CLAIMS.map((claim) =>
        evaluateReleaseClaim(claim, evidence),
      ),
      next_cursor: rows.length > limit ? page[page.length - 1].id : null,
      pagination: 'LIVE_KEYSET' as const,
    };
  }
}
