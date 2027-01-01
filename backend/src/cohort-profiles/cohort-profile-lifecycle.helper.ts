/** Shared refusals and keyset paging of the feature-08 lifecycles. */
import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import type {
  CohortProfileLifecycleAuthorityPort,
  CohortProfileLifecycleFamily,
  ProfileCellOperatorAuthority,
} from './cohort-profile-lifecycle.port';
import type { DutyRuleActor } from '../auth/duty-conflicts/duty-rules.types';
import {
  CONTROL_PAGE_DEFAULT,
  CONTROL_PAGE_MAX,
} from './release-control-read.helper';

function notNamed(): DomainException {
  return new DomainException(
    ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED,
    'This operation is not granted to the caller.',
  );
}

export async function requireDrafter(
  authority: CohortProfileLifecycleAuthorityPort,
  family: CohortProfileLifecycleFamily,
  actorId: string,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  if (!(await authority.isNamedDrafter('platform', family, actorId, tx))) {
    throw notNamed();
  }
}

export async function requireApprover(
  authority: CohortProfileLifecycleAuthorityPort,
  family: CohortProfileLifecycleFamily,
  actorId: string,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  if (!(await authority.isNamedApprover('platform', family, actorId, tx))) {
    throw notNamed();
  }
}

/**
 * Never a support session; a live platform operator; and, for a write, a fresh
 * step-up of the acting session.
 */
export async function requireOperator(
  authority: ProfileCellOperatorAuthority,
  actor: DutyRuleActor,
  step: 'read' | 'write',
  request?: Request,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  if (
    actor.impersonated ||
    !(await authority.isPlatformOperator(actor.principalId, tx))
  ) {
    throw notNamed();
  }
  if (
    step === 'write' &&
    !(await authority.hasFreshStepUp(actor, request, tx))
  ) {
    throw new StepUpRefusal(
      ErrorCode.LIFECYCLE_STEP_UP_REQUIRED,
      'Confirm your identity again to do this.',
    );
  }
}

/** Lists are readable by a person named as drafter or as approver. */
export async function requireReader(
  authority: CohortProfileLifecycleAuthorityPort,
  family: CohortProfileLifecycleFamily,
  actorId: string,
): Promise<void> {
  if (await authority.isNamedDrafter('platform', family, actorId)) return;
  await requireApprover(authority, family, actorId);
}

export function draftNotFound(): DomainException {
  return new DomainException(
    ErrorCode.RESOURCE_NOT_FOUND,
    'No such draft exists.',
  );
}

export function tenantNotFound(): DomainException {
  return new DomainException(
    ErrorCode.RESOURCE_NOT_FOUND,
    'No such tenant exists.',
  );
}

export function transitionConflict(reason: string): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_TRANSITION_CONFLICT,
    'The record changed since this request was prepared; read it again.',
    { reason },
  );
}

export function transitionNotPermitted(reason: string): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_TRANSITION_NOT_PERMITTED,
    'This publication is not permitted.',
    { reason },
  );
}

/** A publication takes effect now or later, never in the past. */
export function effectiveFrom(requested: string | undefined, now: Date): Date {
  if (requested === undefined) return now;
  const at = new Date(requested);
  if (at.getTime() < now.getTime()) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'effective_from cannot be in the past.',
      { field: 'effective_from' },
    );
  }
  return at;
}

export interface LifecyclePageQuery {
  cursor?: string;
  limit?: number;
}

/** One row more than the page, so a further page is seen and never guessed. */
export function keysetTake(query: LifecyclePageQuery): number {
  const size = Math.min(
    Math.max(query.limit ?? CONTROL_PAGE_DEFAULT, 1),
    CONTROL_PAGE_MAX,
  );
  return size + 1;
}

/** Order and position; each read states its own `take` beside these. */
export function keysetArgs(query: LifecyclePageQuery) {
  return {
    orderBy: [{ created_at: 'desc' as const }, { id: 'desc' as const }],
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
  };
}

export function keysetPage<T extends { id: string }>(
  rows: T[],
  query: LifecyclePageQuery,
): { items: T[]; next_cursor: string | null } {
  const size = keysetTake(query) - 1;
  const items = rows.slice(0, size);
  return {
    items,
    next_cursor: rows.length > size ? items[items.length - 1].id : null,
  };
}
