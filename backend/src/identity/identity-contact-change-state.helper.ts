import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ContactChannel } from './identity-contact-change-crypto.helper';
import type { IdentityContactChangeViewDto } from './dto/identity-account.dto';

/**
 * US-21.4 / FR-027 contact-change state machine and neutral refusals.
 *
 *   open --(old proof)--> old_proven --(new proof)--> new_proven
 *   new_proven --(apply + revoke + audit)--> completed | disputed
 *   open | old_proven --(cancel | attempts spent)--> cancelled
 *   open | old_proven --(expires_at passed)--> expired
 *
 * new_proven cannot be cancelled: the provider may already hold the new
 * value, so the only way out is to finish (retry) and never a contradiction.
 */
export const CONTACT_CHANGE_STATES = [
  'open',
  'old_proven',
  'new_proven',
  'completed',
  'disputed',
  'cancelled',
  'expired',
] as const;
export type ContactChangeState = (typeof CONTACT_CHANGE_STATES)[number];

export const OPEN_CONTACT_CHANGE_STATES: readonly ContactChangeState[] = [
  'open',
  'old_proven',
  'new_proven',
];
export const EXPIRABLE_STATES: readonly ContactChangeState[] = [
  'open',
  'old_proven',
];

export type OldProofMethod = 'code' | 'operator_assisted';

export interface ContactChangeRow {
  id: string;
  tenant_id: string;
  principal_id: string;
  channel: string;
  new_contact_digest: string;
  request_digest: string;
  old_proof_method: string;
  old_code_hash: string | null;
  old_code_attempts: number;
  new_code_hash: string | null;
  new_code_attempts: number;
  operator_id: string | null;
  state: string;
  expires_at: Date;
  version: number;
}

export const CONTACT_CHANGE_SELECT = {
  id: true,
  tenant_id: true,
  principal_id: true,
  channel: true,
  new_contact_digest: true,
  request_digest: true,
  old_proof_method: true,
  old_code_hash: true,
  old_code_attempts: true,
  new_code_hash: true,
  new_code_attempts: true,
  operator_id: true,
  state: true,
  expires_at: true,
  version: true,
} as const;

/** The outward projection: never a contact, digest, code hash or actor id. */
export function contactChangeView(
  row: ContactChangeRow,
): IdentityContactChangeViewDto {
  return {
    id: row.id,
    state: row.state as ContactChangeState,
    channel: row.channel as ContactChannel,
    old_proof_method: row.old_proof_method as OldProofMethod,
    awaiting_second_administrator:
      row.state === 'open' &&
      row.old_proof_method === 'operator_assisted' &&
      row.operator_id !== null,
    expires_at: row.expires_at.toISOString(),
    version: row.version,
  };
}

export const CONTACT_CHANGE_REFUSED_MESSAGE =
  'The contact change could not be confirmed.';

/** One neutral refusal: unknown id, wrong code, wrong contact, wrong owner. */
export function contactChangeRefused(): DomainException {
  return new DomainException(
    ErrorCode.IDENTITY_CONTACT_CHANGE_REFUSED,
    CONTACT_CHANGE_REFUSED_MESSAGE,
  );
}

export function contactChangeBudgetSpent(): DomainException {
  return new DomainException(
    ErrorCode.IDENTITY_CONTACT_CHANGE_BUDGET,
    'Too many confirmation codes right now. Try again later.',
  );
}

export function contactChangeAlreadyOpen(): DomainException {
  return new DomainException(
    ErrorCode.IDENTITY_CONTACT_CHANGE_OPEN,
    'Complete or cancel your open contact change first.',
  );
}

export function contactChangeWrongState(): DomainException {
  return new DomainException(
    ErrorCode.IDENTITY_CONTACT_CHANGE_STATE,
    'This step is not available for the contact change right now.',
  );
}

export function contactChangeNotStarted(): DomainException {
  return new DomainException(
    ErrorCode.IDENTITY_CONTACT_CHANGE_NOT_STARTED,
    'The contact change could not be started.',
  );
}

export function contactChangeUnavailable(): DomainException {
  return new DomainException(
    ErrorCode.IDENTITY_CONTACT_CHANGE_UNAVAILABLE,
    'The contact change could not finish. Retry the same step.',
  );
}

export function intentReusedWithDifferentRequest(): ConflictException {
  return new ConflictException({
    code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    message: 'This intent is already bound to different request content.',
  });
}

/**
 * Load one change owned by this principal in this tenant. Every read carries
 * tenant_id AND principal_id (Prisma bypasses RLS); an expirable row past its
 * expiry is moved to `expired` by compare-and-set before it is returned.
 */
export async function loadOwnContactChange(
  prisma: PrismaService,
  scope: { tenantId: string; principalId: string },
  id: string,
  now: Date,
): Promise<ContactChangeRow> {
  const row = await prisma.identity_contact_changes.findFirst({
    where: { id, tenant_id: scope.tenantId, principal_id: scope.principalId },
    select: CONTACT_CHANGE_SELECT,
  });
  if (!row) throw contactChangeRefused();
  return expireIfDue(prisma, row, now);
}

export async function expireIfDue(
  prisma: PrismaService,
  row: ContactChangeRow,
  now: Date,
): Promise<ContactChangeRow> {
  if (
    !EXPIRABLE_STATES.includes(row.state as ContactChangeState) ||
    row.expires_at.getTime() > now.getTime()
  ) {
    return row;
  }
  const next = await casState(prisma, row, 'expired', now, {
    old_code_hash: null,
    new_code_hash: null,
  });
  return next ?? row;
}

/** US-21.4: cancel the caller's own change; new_proven must finish instead. */
export async function cancelOwnContactChange(
  prisma: PrismaService,
  scope: { tenantId: string; principalId: string },
  id: string,
  now: Date,
): Promise<IdentityContactChangeViewDto> {
  const row = await loadOwnContactChange(prisma, scope, id, now);
  if (row.state === 'cancelled' || row.state === 'expired') {
    return contactChangeView(row);
  }
  if (!EXPIRABLE_STATES.includes(row.state as ContactChangeState)) {
    throw contactChangeWrongState();
  }
  const next = await prisma.$transaction(async (tx) => {
    const updated = await casState(tx, row, 'cancelled', now, {
      old_code_hash: null,
      new_code_hash: null,
      cancelled_at: now,
      cancel_reason: 'principal_cancelled',
    });
    if (!updated) return null;
    await tx.audit_logs.create({
      data: {
        tenant_id: scope.tenantId,
        user_id: scope.principalId,
        action: 'identity.contact.change_cancelled',
        resource_type: 'identity_contact_change',
        resource_id: row.id,
        status: 'success',
        changes: { version: updated.version },
      },
    });
    return updated;
  });
  if (!next) throw contactChangeWrongState();
  return contactChangeView(next);
}

/** The caller's one open change, or null (bounded: at most one row). */
export async function currentOwnContactChange(
  prisma: PrismaService,
  scope: { tenantId: string; principalId: string },
  now: Date,
): Promise<IdentityContactChangeViewDto | null> {
  const row = await prisma.identity_contact_changes.findFirst({
    where: {
      tenant_id: scope.tenantId,
      principal_id: scope.principalId,
      state: { in: [...OPEN_CONTACT_CHANGE_STATES] },
    },
    select: CONTACT_CHANGE_SELECT,
  });
  if (!row) return null;
  const current = await expireIfDue(prisma, row, now);
  return OPEN_CONTACT_CHANGE_STATES.includes(
    current.state as ContactChangeState,
  )
    ? contactChangeView(current)
    : null;
}

/** Compare-and-set on (id, tenant, state, version); null when it lost a race. */
export async function casState(
  prisma: Pick<PrismaService, 'identity_contact_changes'>,
  row: ContactChangeRow,
  to: ContactChangeState,
  now: Date,
  extra: Record<string, unknown> = {},
): Promise<ContactChangeRow | null> {
  const updated = await prisma.identity_contact_changes.updateMany({
    where: {
      id: row.id,
      tenant_id: row.tenant_id,
      principal_id: row.principal_id,
      state: row.state,
      version: row.version,
    },
    data: { ...extra, state: to, version: row.version + 1, updated_at: now },
  });
  if (updated.count !== 1) return null;
  return {
    ...row,
    ...(extra as Partial<ContactChangeRow>),
    state: to,
    version: row.version + 1,
  };
}
