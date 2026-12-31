import {
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import type { Request } from 'express';
import { elevationRequired } from '../auth/web-ceremonies/ceremony-errors.helper';
import { requestGrantPrincipalId } from '../common/request-identity';
import {
  horizonDates,
  resolveIdempotencyHorizon,
} from '../common/interceptors/idempotency-window.helper';
import { PrismaService } from '../prisma/prisma.service';
import { COHORT_PROFILE_STEP_UP } from './cohort-profiles-capability.port';
import { intentConflict } from './cohort-profiles-intent.helper';
import { requestDigest } from './cohort-profiles-schema';
import {
  requireApprover,
  requireDrafter,
} from './cohort-profile-lifecycle.helper';
import {
  COHORT_PROFILE_LIFECYCLE_AUTHORITY,
  type CohortProfileLifecycleAuthorityPort,
} from './cohort-profile-lifecycle.port';
import {
  COHORT_MEMBERSHIP_DRAFT_DUTY,
  COHORT_MEMBERSHIP_PUBLISH_DUTY,
} from './cohort-membership-duties';
import type { DutyStepUp } from './cohort-membership-step-up.helper';

/** FR-011: run before even a completed idempotency response can be returned. */
@Injectable()
export class CohortMembershipWriteGuard implements CanActivate {
  constructor(
    @Inject(COHORT_PROFILE_LIFECYCLE_AUTHORITY)
    private readonly authority: CohortProfileLifecycleAuthorityPort,
    @Inject(COHORT_PROFILE_STEP_UP) private readonly stepUp: DutyStepUp,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<
      Request<Record<string, string>, unknown, Record<string, unknown>> & {
        user?: {
          sub?: string;
          actorSub?: string;
          impersonationSessionId?: string;
        };
      }
    >();
    const actor = requestGrantPrincipalId(req);
    const action = context.getHandler().name;
    if (action !== 'draft' && action !== 'publish') return false;
    const draft = action === 'draft';
    const check = draft ? requireDrafter : requireApprover;
    await check(this.authority, 'release.cohort_membership', actor);
    const duty = draft
      ? COHORT_MEMBERSHIP_DRAFT_DUTY
      : COHORT_MEMBERSHIP_PUBLISH_DUTY;
    const fresh = await this.stepUp.hasFreshElevation(actor, duty, req);
    if (draft) await this.checkChallenge(actor, req.body, fresh);
    if (!fresh) throw elevationRequired();
    return true;
  }

  // A challenge remembers only a digest, never the reason or a replayable
  // response. This namespace cannot reserve the HTTP key. Bind the actor's
  // intent even when the client changes or omits the transport header.
  private async checkChallenge(
    actor: string,
    body: Record<string, unknown> | undefined,
    fresh: boolean,
  ) {
    if (!body || typeof body.intent_id !== 'string' || !isUUID(body.intent_id))
      return;
    const key = `membership-challenge:${actor}:${body.intent_id.toLowerCase()}`;
    const digest = requestDigest('cohort.membership.draft', body);
    const select = { semantic_digest: true };
    const where = { key, tenant_id: null };
    const store = this.prisma.idempotency_keys;
    if (!fresh) {
      const dates = horizonDates(resolveIdempotencyHorizon(process.env));
      await store.createMany({
        data: [
          {
            key,
            method: 'POST',
            path: '/control/cohort-memberships/drafts',
            tenant_id: null,
            semantic_digest: digest,
            expires_at: dates.expiresAt,
            retain_until: dates.retainUntil,
          },
        ],
        skipDuplicates: true,
      });
    }
    const challenge = await store.findUnique({ where, select });
    if (challenge && challenge.semantic_digest !== digest)
      throw intentConflict();
  }
}
