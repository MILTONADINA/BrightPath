import { createHash } from 'crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ALUMNI_OEC_FLAG_READER,
  type AlumniOecFlagReader,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import {
  createEligibilityFromAward,
  type AlumniOnboardingPorts,
} from './alumni-onboarding-invitation.helper';

/**
 * FR-001 / US-48.1: server-side seam between the learner award / graduation
 * publication path and the minimum private alumni eligibility record.
 *
 * There is NO client route (spec API table: `POST /alumni/eligibility/from-award`
 * is "server job entry ... no client call"). The publishing module calls
 * `onAwardPublished` AFTER its own publication has committed and outside its
 * transaction, so the immutable academic outcome never depends on alumni
 * state and is never copied: only the award reference travels.
 *
 * Deny by default. The hook writes nothing while
 *  - `alumni.onboarding.enabled` is off (no signed profile admits it), or
 *  - the onboarding ports are unconfigured (no BPA-ACADEMIC-PUBLICATION feed,
 *    no LB-08 purpose and legal-basis row), which is the shipped state.
 *
 * OPEN QUESTION (OQ-48-G1-1): no immutable award/graduation publication seam
 * exists in backend/src today. `PATCH /students/:id/status` -> `graduated`
 * is a mutable enrolment status, not a published award, so it is NOT wired
 * here. Until BPA-ACADEMIC-PUBLICATION ships a publish service (owner: the
 * academic-publication feature), nothing calls this hook and the
 * `awardFacts` port stays unconfigured.
 */

export const ALUMNI_ONBOARDING_PORTS = Symbol('ALUMNI_ONBOARDING_PORTS');

/** What the publishing module knows at publication time: references only. */
export interface AlumniAwardPublishedEvent {
  tenantId: string;
  /** The leaf school whose authority published the award. */
  organizationId: string;
  /** The immutable published award or graduation record. */
  awardRefId: string;
}

export type AlumniEligibilityHookResult =
  | { outcome: 'DISABLED' }
  | { outcome: 'RECORDED'; eligibilityId: string }
  | { outcome: 'REFUSED'; code: string };

/**
 * One intent per award: a re-delivered publication of the same award replays
 * the committed eligibility instead of creating a second one.
 */
export function awardEligibilityIntentId(
  tenantId: string,
  awardRefId: string,
): string {
  const digest = createHash('sha256')
    .update(
      `alumni.eligibility.from-award\u0000${tenantId}\u0000${awardRefId}`,
      'utf8',
    )
    .digest('hex');
  return `alumni-eligibility-award:${digest}`;
}

function refusalCode(error: DomainException): string {
  const body = error.getResponse() as { code?: string };
  return body?.code ?? error.code;
}

@Injectable()
export class AlumniEligibilityAwardHook {
  private readonly logger = new Logger(AlumniEligibilityAwardHook.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ALUMNI_OEC_FLAG_READER) private readonly flags: AlumniOecFlagReader,
    @Inject(ALUMNI_ONBOARDING_PORTS)
    private readonly ports: AlumniOnboardingPorts,
  ) {}

  /**
   * Called once per published award. A refusal (no purpose/legal basis,
   * unpublished award, cross-scope award) is returned, not thrown: the
   * academic publication has already happened and must not be undone by an
   * alumni refusal. Infrastructure failures propagate so the caller's outbox
   * can retry with the same intent.
   */
  async onAwardPublished(
    event: AlumniAwardPublishedEvent,
  ): Promise<AlumniEligibilityHookResult> {
    if (!this.flags.isEnabled('alumni.onboarding.enabled'))
      return { outcome: 'DISABLED' };

    // Tenant AND school predicate: the award must belong to the exact leaf
    // school the publisher names; anything else is treated as not found.
    const award = await this.ports.awardFacts(event.tenantId, event.awardRefId);
    if (!award || award.organizationId !== event.organizationId) {
      return { outcome: 'REFUSED', code: ErrorCode.RESOURCE_NOT_FOUND };
    }

    try {
      const row = await createEligibilityFromAward(
        { prisma: this.prisma, audit: this.audit },
        this.ports,
        {
          tenantId: event.tenantId,
          awardRefId: event.awardRefId,
          intentId: awardEligibilityIntentId(event.tenantId, event.awardRefId),
        },
      );
      return { outcome: 'RECORDED', eligibilityId: (row as { id: string }).id };
    } catch (error) {
      if (error instanceof DomainException) {
        const code = refusalCode(error);
        // Code only: never the learner, award or school identifier.
        this.logger.warn(`alumni eligibility refused: ${code}`);
        return { outcome: 'REFUSED', code };
      }
      throw error;
    }
  }
}
