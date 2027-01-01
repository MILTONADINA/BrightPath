import { Inject, Injectable, Optional } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import {
  COHORT_PROFILE_PLATFORM_CAPABILITIES,
  type CohortProfileCapability,
} from '../common/capabilities/cohort-profiles.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import {
  COHORT_PROFILE_CAPABILITY_GRANTS,
  COHORT_PROFILE_STEP_UP,
  NoCohortProfilesStepUp,
  type CohortProfilesCapabilityGrantPort,
  type CohortProfilesStepUpPort,
} from './cohort-profiles-capability.port';
import type {
  OperatorDraftContent,
  OperatorDrafterSource,
} from './operator-draft.helper';
import { OperatorDraftsService } from './operator-drafts.service';

/** A real request has headers; anything else names no acting session. */
function isHttpRequest(value: unknown): value is Request {
  return typeof value === 'object' && value !== null && 'headers' in value;
}

/**
 * Authorization for feature 08 (FR-009, INV-AUTHZ-001, INV-AUTHZ-025): the
 * tenant comes from the verified token, control-plane scope is never caller
 * selected, and no role label confers authority. Unknown and unauthorized
 * callers receive the same refusal, before any domain read. An operator write
 * also needs a step-up (feature 30 FR-061), and an approval a stored drafter
 * who is someone else (FR-063).
 */
@Injectable()
export class CohortProfilesAccessService {
  constructor(
    @Inject(COHORT_PROFILE_CAPABILITY_GRANTS)
    private readonly grants: CohortProfilesCapabilityGrantPort,
    @Optional()
    @Inject(COHORT_PROFILE_STEP_UP)
    private readonly stepUp: CohortProfilesStepUpPort = new NoCohortProfilesStepUp(),
    @Optional()
    @Inject(OperatorDraftsService)
    private readonly drafts?: OperatorDrafterSource,
  ) {}

  async requirePlatform(
    actorUserId: string,
    capability: CohortProfileCapability,
    drafterId?: string,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const question: Parameters<
      CohortProfilesCapabilityGrantPort['platformGranted']
    > = [actorUserId, capability, drafterId];
    if (tx) question.push(tx);
    const granted =
      COHORT_PROFILE_PLATFORM_CAPABILITIES.has(capability) &&
      (await this.grants.platformGranted(...question));
    if (!granted) throw this.denied();
  }

  /** The grant first, so a missing one reveals nothing else; then the step-up. */
  async requireOperatorWrite(
    actorUserId: string,
    capability: CohortProfileCapability,
    request: unknown,
    drafterId?: string,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    await this.requirePlatform(actorUserId, capability, drafterId, tx);
    await this.requireStepUp(actorUserId, capability, request, tx);
  }

  /** An approval of exactly this content, by someone who did not draft it. */
  async requireApproval(
    actorUserId: string,
    capability: CohortProfileCapability,
    content: OperatorDraftContent,
    request: unknown,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const drafterId = await this.drafts?.drafterFor(actorUserId, content);
    // Held here as well, so no grant binding admits without a drafter.
    if (!drafterId || drafterId === actorUserId) throw this.denied();
    await this.requireOperatorWrite(
      actorUserId,
      capability,
      request,
      drafterId,
      tx,
    );
  }

  async requireStepUp(
    actorUserId: string,
    capability: CohortProfileCapability,
    request: unknown,
    tx?: Prisma.TransactionClient,
  ): Promise<void> {
    const proof: Parameters<CohortProfilesStepUpPort['hasFreshElevation']> = [
      actorUserId,
      capability,
      isHttpRequest(request) ? request : undefined,
    ];
    if (tx) proof.push(tx);
    const fresh = await this.stepUp.hasFreshElevation(...proof);
    if (fresh !== true) {
      throw new StepUpRefusal(
        ErrorCode.LIFECYCLE_STEP_UP_REQUIRED,
        'A fresh step-up for this operation is required',
        { capability },
      );
    }
  }

  async requireTenant(
    tenantId: string,
    actorUserId: string,
    capability: CohortProfileCapability,
  ): Promise<void> {
    const granted =
      !COHORT_PROFILE_PLATFORM_CAPABILITIES.has(capability) &&
      (await this.grants.tenantGranted(tenantId, actorUserId, capability));
    if (!granted) throw this.denied();
  }

  private denied(): DomainException {
    return new DomainException(
      ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
      'This operation is not granted to the caller.',
    );
  }
}
