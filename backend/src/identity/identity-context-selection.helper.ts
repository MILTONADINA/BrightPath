import { Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { contextDenied, selectContext } from './identity-contexts.helper';
import { intentReusedWithDifferentRequest } from './identity-contact-change-state.helper';
import {
  isUniqueViolation,
  relationshipRequestDigest,
} from './learner-relationship-write.helper';
import type {
  IdentityContextDto,
  IdentityContextSelectDto,
} from './dto/identity-account.dto';

/**
 * US-21.6 / FR-015 / FR-009: a bound context selection.
 *
 * Behind the server-side flag `identity.context-selection` (default OFF;
 * spec "Rollout, Migration & Feature Flags"). The flag is read only from the
 * server's deployment configuration; no role, header or body can turn it on.
 *
 * - OFF: today's behaviour. The requested context is revalidated against the
 *   live role rows read for THIS request and answered; nothing is written.
 * - ON: after the same revalidation, ONE transaction writes the
 *   identity_context_selections row bound to the caller's server-side session
 *   id (the verified token's session claim, never body/header) and the
 *   audit_logs fact `identity.context.selected` with opaque ids only. A
 *   denied selection writes an identifier-free `identity.context.denied`
 *   log row (no principal, school or requested id).
 *
 * ZERO_OR_ONE by (tenant, principal, intent_id): replaying the same intent
 * with the same content returns the recorded context and writes nothing; the
 * same intent with other content is IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_
 * REQUEST. Revalidation runs BEFORE replay so a membership removed since the
 * first call is denied before any effect (FR-009: cached or previously
 * selected state never creates scope).
 *
 * A selection grants nothing on its own: every later protected request still
 * resolves its live chain (FR-009).
 */

export const IDENTITY_CONTEXT_SELECTION_FLAG = 'identity.context-selection';
/** Deployment configuration key for the flag (server environment only). */
export const IDENTITY_CONTEXT_SELECTION_FLAG_ENV =
  'BP_FLAG_IDENTITY_CONTEXT_SELECTION';

/** Exactly `on` enables the flag; anything else is OFF (fail closed). */
export function identityContextSelectionEnabled(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  return env[IDENTITY_CONTEXT_SELECTION_FLAG_ENV] === 'on';
}

export interface ContextSelectionContext {
  tenantId: string;
  principalId: string;
  /** Session id from the verified token only; null when the token has none. */
  sessionId: string | null;
  now: Date;
}

export interface ContextSelectionDeps {
  prisma: PrismaService;
  env?: Readonly<Record<string, string | undefined>>;
}

const SELECTION_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  request_digest: true,
} as const;

interface SelectionRow {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  request_digest: string;
}

const logger = new Logger('IdentityContextSelection');

export function contextSelectionDigest(
  principalId: string,
  sessionId: string,
  organizationId: string | null,
): string {
  return relationshipRequestDigest('identity.context.select', principalId, {
    organization_id: organizationId,
    session_id: sessionId,
  });
}

export async function selectBoundContext(
  deps: ContextSelectionDeps,
  ctx: ContextSelectionContext,
  liveRows: readonly ActorRoleRow[],
  body: IdentityContextSelectDto,
): Promise<IdentityContextDto> {
  const enabled = identityContextSelectionEnabled(deps.env);
  const organizationId = body.organization_id ?? null;
  let match: IdentityContextDto;
  try {
    match = selectContext(ctx.tenantId, liveRows, organizationId);
  } catch (error) {
    if (enabled) await recordDenial(deps.prisma, ctx, 'not_live');
    throw error;
  }
  if (!enabled) return match;
  if (!ctx.sessionId) {
    // No server-side session to bind to: refuse, never bind to a guess.
    await recordDenial(deps.prisma, ctx, 'no_session');
    throw contextDenied();
  }
  const sessionId = ctx.sessionId;
  const digest = contextSelectionDigest(
    ctx.principalId,
    sessionId,
    match.organization_id,
  );
  const prior = await findIntent(deps.prisma, ctx, body.intent_id);
  if (prior) return replayed(prior, digest);

  try {
    await deps.prisma.$transaction(async (tx) => {
      const id = randomUUID();
      await tx.identity_context_selections.create({
        data: {
          id,
          tenant_id: ctx.tenantId,
          organization_id: match.organization_id,
          scope: match.organization_id === null ? 'tenant' : 'school',
          principal_id: ctx.principalId,
          session_id: sessionId,
          intent_id: body.intent_id,
          request_digest: digest,
          selected_at: ctx.now,
        },
      });
      await tx.audit_logs.create({
        data: {
          tenant_id: ctx.tenantId,
          user_id: ctx.principalId,
          school_id: match.organization_id,
          action: 'identity.context.selected',
          resource_type: 'identity_context_selection',
          resource_id: id,
          status: 'success',
          changes: {
            scope: match.organization_id === null ? 'tenant' : 'school',
          },
        },
      });
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // A concurrent retry of the same intent committed first: answer its row.
    const raced = await findIntent(deps.prisma, ctx, body.intent_id);
    if (!raced) throw error;
    return replayed(raced, digest);
  }
  return { tenant_id: match.tenant_id, organization_id: match.organization_id };
}

function replayed(row: SelectionRow, digest: string): IdentityContextDto {
  if (row.request_digest !== digest) throw intentReusedWithDifferentRequest();
  return { tenant_id: row.tenant_id, organization_id: row.organization_id };
}

/** Account-level record: scoped by tenant + principal (no school column applies). */
async function findIntent(
  prisma: PrismaService,
  ctx: ContextSelectionContext,
  intentId: string,
): Promise<SelectionRow | null> {
  return prisma.identity_context_selections.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      principal_id: ctx.principalId,
      intent_id: intentId,
    },
    select: SELECTION_SELECT,
  });
}

/**
 * Identifier-free denial fact: no principal, school, requested id or session
 * id is stored. The tenant column is the caller's own session tenant (the
 * table requires it). A failed write never turns the denial into a success.
 */
async function recordDenial(
  prisma: PrismaService,
  ctx: ContextSelectionContext,
  reasonClass: 'not_live' | 'no_session',
): Promise<void> {
  try {
    await prisma.audit_logs.create({
      data: {
        tenant_id: ctx.tenantId,
        user_id: null,
        resource_id: null,
        school_id: null,
        action: 'identity.context.denied',
        resource_type: 'identity_context_selection',
        status: 'denied',
        changes: { reason_class: reasonClass },
      },
    });
  } catch (error) {
    // The denial still stands; record only the failure class, no identifiers.
    logger.warn(
      `identity.context.denied log write failed: ${
        error instanceof Error ? error.name : 'unknown'
      }`,
    );
  }
}
