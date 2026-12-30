import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { COUNSELING_AUDIT_PURPOSE } from './counseling-audit-fact.helper';
import { referrerRelatesToLearner } from './counseling-referral.helper';
import {
  supportActionAudit,
  withdrawSupportShares,
} from './counseling-support-plan.helper';

/** Live shares examined per call; the caller repeats while `remaining` is true. */
export const SHARE_RECHECK_BATCH = 100;

/**
 * The tables the re-check may touch. counseling_safety_actions is deliberately
 * absent: a share withdrawal never suppresses an authorized safety action.
 */
export type ShareRecheckDb = Pick<
  Prisma.TransactionClient,
  | 'counseling_support_actions'
  | 'counseling_cases'
  | 'counseling_referrals'
  | 'staff'
  | 'students'
  | 'student_enrollments'
>;

export interface ShareRecheckScope {
  tenantId: string;
  organizationId: string;
  /** Narrows the re-check to one case; the whole school otherwise. */
  caseId?: string;
}

export interface ShareRecheckResult {
  examined: number;
  withdrawn: number;
  /** True when more live shares exist after this batch. */
  remaining: boolean;
}

interface LiveShare {
  id: string;
  case_id: string;
  shared_by: string;
  recipient_principal_id: string;
}

/**
 * Re-checks the authority of live support-action shares when a class
 * assignment ends (FR-006; edge case "a support-plan share is queued, then the
 * teacher's assignment to the learner ends"). A share whose recipient is no
 * longer the class teacher of the case's learner, by the same relationship
 * predicate a share is created under, is withdrawn through
 * withdrawSupportShares. The batch and its audit fact commit in one transaction.
 *
 * Internal only: there is no route and no schedule, because the spec names the
 * consent/assignment-change job but neither its trigger nor its cadence. A
 * consent change has no stored consent state to re-check (consent_ref is an
 * opaque reference), so only the assignment half runs here.
 */
@Injectable()
export class CounselingShareRecheckService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  recheckShares(scope: ShareRecheckScope): Promise<ShareRecheckResult> {
    return this.prisma.$transaction(async (tx) => {
      const db: ShareRecheckDb = tx;
      const rows: LiveShare[] = await db.counseling_support_actions.findMany({
        where: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          revoked_at: null,
          ...(scope.caseId ? { case_id: scope.caseId } : {}),
        },
        select: {
          id: true,
          case_id: true,
          shared_by: true,
          recipient_principal_id: true,
        },
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        take: SHARE_RECHECK_BATCH + 1,
      });
      const batch = rows.slice(0, SHARE_RECHECK_BATCH);
      // The read looks one row past the batch, so this is a "more remain"
      // flag, never a count: the caller re-runs until it is false.
      const hasMore = rows.length > SHARE_RECHECK_BATCH;
      const learners = await this.learnersOf(db, scope, batch);
      const stale = await this.staleShares(db, scope, batch, learners);
      const now = new Date();
      let withdrawn = 0;
      for (const [key, ids] of stale) {
        const [caseId, sharedBy] = key.split('|');
        withdrawn += await withdrawSupportShares(
          db,
          scope.tenantId,
          caseId,
          sharedBy,
          now,
          { organizationId: scope.organizationId, ids },
        );
      }
      if (withdrawn > 0) {
        await this.audit.logAwait(
          supportActionAudit(scope.tenantId, null, 'UPDATE', {
            scope: 'support_action.share_withdrawn',
            purpose: COUNSELING_AUDIT_PURPOSE.ASSIGNMENT_RECHECK,
            withdrawn,
          }),
          { tx },
        );
      }
      return {
        examined: batch.length,
        withdrawn,
        remaining: hasMore,
      };
    });
  }

  /** case id -> learner id, read under the tenant and school predicates. */
  private async learnersOf(
    db: ShareRecheckDb,
    scope: ShareRecheckScope,
    shares: LiveShare[],
  ): Promise<Map<string, string>> {
    const caseIds = [...new Set(shares.map((s) => s.case_id))];
    if (caseIds.length === 0) return new Map();
    const cases = await db.counseling_cases.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        id: { in: caseIds },
      },
      select: { id: true, referral_id: true },
      take: caseIds.length, // id is unique: one row per requested id
    });
    const referrals = await db.counseling_referrals.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        id: { in: cases.map((c) => c.referral_id) },
      },
      select: { id: true, learner_id: true },
      take: cases.length, // id is unique: at most one referral per case
    });
    const byReferral = new Map(referrals.map((r) => [r.id, r.learner_id]));
    const out = new Map<string, string>();
    for (const c of cases) {
      const learner = byReferral.get(c.referral_id);
      if (learner) out.set(c.id, learner);
    }
    return out;
  }

  /**
   * Groups the shares that lost authority by (case, sharer). A share whose case
   * or learner cannot be resolved in this school fails closed and is withdrawn.
   */
  private async staleShares(
    db: ShareRecheckDb,
    scope: ShareRecheckScope,
    shares: LiveShare[],
    learners: Map<string, string>,
  ): Promise<Map<string, string[]>> {
    const verdicts = new Map<string, boolean>();
    const stale = new Map<string, string[]>();
    for (const share of shares) {
      const learner = learners.get(share.case_id);
      let related = false;
      if (learner) {
        const key = `${share.recipient_principal_id}|${learner}`;
        const known = verdicts.get(key);
        related =
          known ??
          (await referrerRelatesToLearner(
            db,
            scope.tenantId,
            scope.organizationId,
            share.recipient_principal_id,
            learner,
          ));
        verdicts.set(key, related);
      }
      if (related) continue;
      const group = `${share.case_id}|${share.shared_by}`;
      stale.set(group, [...(stale.get(group) ?? []), share.id]);
    }
    return stale;
  }
}
