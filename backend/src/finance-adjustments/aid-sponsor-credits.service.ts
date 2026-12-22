import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';
import {
  FinanceAdjustmentsSponsorCreditPageDto,
  FinanceAdjustmentsSponsorCreditQueryDto,
} from './dto/finance-adjustments-sponsor-credit.dto';
import { writeFinanceAdjustmentsReadAudits } from './finance-adjustments-intent.helper';
import {
  boundedLimit,
  leafWhere,
  notInScope,
} from './finance-adjustments-scope.helper';
import { projectSponsorCredit } from './aid-sponsor-credits.helper';
import { liveSponsorships } from './aid-sponsor-relationships.helper';

/**
 * FR-016 (BP-AID-CREDIT-001) sponsor-facing read: "a sponsor cannot read family
 * or academic details by funding it". A sponsor reads only the minimum
 * disclosure of a credit (SPONSOR_CREDIT_FIELDS), and only when the credit's
 * award is LINKED (aid_award_sponsorships) to one of the caller's own LIVE
 * sponsor relationships (Feature 21) for that award's learner, and that link is
 * not revoked, in the tenant
 * and the one school its grant names. An award with no link is shown to no
 * sponsor. The relationships are re-read on every request, so an ended one
 * stops the read at the next call. The page carries no total, so a count never
 * reveals an unauthorised award; a named award the caller may not read is
 * refused exactly like an unknown one.
 */
@Injectable()
export class AidSponsorCreditsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    p: FinanceAdjustmentsPrincipal,
    q: FinanceAdjustmentsSponsorCreditQueryDto,
  ): Promise<FinanceAdjustmentsSponsorCreditPageDto> {
    const limit = boundedLimit(q.limit);
    const sponsorships = await liveSponsorships(this.prisma, p);
    const page =
      sponsorships.length === 0
        ? []
        : await this.prisma.aid_credits.findMany({
            where: {
              ...leafWhere(p),
              ...(q.after ? { id: { gt: q.after } } : {}),
              decision: {
                ...leafWhere(p),
                outcome: 'award',
                ...(q.award_id ? { id: q.award_id } : {}),
                // Each pair is one relationship AND the learner it covers.
                OR: sponsorships.map((s) => ({
                  application: { ...leafWhere(p), student_id: s.learnerId },
                  // A revoked link admits no read.
                  sponsorships: {
                    some: {
                      ...leafWhere(p),
                      sponsor_relationship_id: s.id,
                      revocations: { none: {} },
                    },
                  },
                })),
              },
            },
            select: {
              id: true,
              decision_id: true,
              amount_minor: true,
              currency: true,
              created_at: true,
              decision: { select: { created_at: true } },
            },
            orderBy: { id: 'asc' },
            take: limit + 1,
          });
    // One answer for an unknown award and an award the caller may not read.
    if (q.award_id && !q.after && page.length === 0) throw notInScope();
    const rows = page.slice(0, limit);
    // Every disclosed credit is audited before the page is returned; a failed
    // write fails the read, so no credit is disclosed unaudited.
    await writeFinanceAdjustmentsReadAudits(
      this.prisma,
      p,
      'aid.credit.sponsor_read',
      'aid_credit',
      rows.map((r) => r.id),
    );
    return {
      items: rows.map(projectSponsorCredit),
      pagination: 'LIVE_KEYSET',
      next_cursor: page.length > limit ? rows[rows.length - 1].id : null,
      completeness: 'COMPLETE',
    };
  }
}
