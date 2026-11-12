import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { releaseOfferReservation } from './admissions-capacity-helper';
import { recordAdmissionFact } from './admissions-fact.helper';
import { RespondentAuthorityBasis } from './admissions-respondent-authority';

/**
 * Application states an applicant may withdraw from (FR-009). DRAFT is not an
 * applicant submission yet (feature 05 owns submission), ACCEPTED may carry a
 * separate enrolment this feature cannot see, and DECLINED, EXPIRED and WITHDRAWN
 * are terminal. Anything else is refused, never cascaded.
 */
export const WITHDRAWABLE_STATES = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'DECIDED',
  'OFFERED',
] as const;

export type CapacityOutcome = 'HELD_FOR_ACCEPTANCE' | 'RELEASED' | 'NONE';

export interface WithdrawalView {
  id: string;
  application_id: string;
  authority_basis: string;
  offer_id: string | null;
  capacity_outcome: string;
  intent_id: string;
  created_at: Date;
}

export interface StoredWithdrawal extends WithdrawalView {
  organization_id: string;
  withdrawn_by: string;
}

export function applicationNotFound(): DomainException {
  return new DomainException(
    ErrorCode.RESOURCE_NOT_FOUND,
    'Application not found.',
  );
}

export function applicationStateConflict(message: string): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT,
    message,
  );
}

export function isStateConflict(error: unknown): boolean {
  return (
    error instanceof DomainException &&
    error.code === ErrorCode.ADMISSIONS_APPLICATION_STATE_CONFLICT
  );
}

/**
 * An accepted application may already back a separate enrolment owned by another
 * feature. Withdrawal never revokes it silently: it refuses, and the enrolment
 * path decides (FR-009).
 */
export function acceptedEnrolmentRefusal(): DomainException {
  return new DomainException(
    ErrorCode.ADMISSIONS_WITHDRAWAL_ACCEPTED_ENROLMENT,
    'The application was accepted; withdraw the separate enrolment through its own path.',
  );
}

export function toWithdrawalView(row: StoredWithdrawal): WithdrawalView {
  return {
    id: row.id,
    application_id: row.application_id,
    authority_basis: row.authority_basis,
    offer_id: row.offer_id ?? null,
    capacity_outcome: row.capacity_outcome,
    intent_id: row.intent_id,
    created_at: row.created_at,
  };
}

/**
 * A replay returns the original withdrawal only for the same application, school
 * and principal; any other request under the same intent is a reused key.
 */
export function withdrawalReplayOrConflict(
  row: StoredWithdrawal,
  applicationId: string,
  organizationId: string,
  principalId: string,
): WithdrawalView {
  const same =
    row.application_id === applicationId &&
    row.organization_id === organizationId &&
    row.withdrawn_by === principalId;
  if (!same) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'This intent was already used for a different withdrawal.',
    );
  }
  return toWithdrawalView(row);
}

/**
 * Withdraws the application's current ISSUED offer, if any, by compare-and-set,
 * and releases its reservation exactly once (releaseOfferReservation is itself a
 * compare-and-set on RESERVED). A concurrent expiry, supersession or response
 * that moved the offer first makes the count 0 and the whole withdrawal rolls
 * back with a typed conflict, so the races converge to one offer state.
 */
export async function withdrawCurrentOffer(
  tx: Prisma.TransactionClient,
  audit: AuditService,
  scope: {
    tenantId: string;
    organizationId: string;
    applicationId: string;
    principalId: string;
  },
  now: Date,
): Promise<{ offerId: string | null; capacityOutcome: CapacityOutcome }> {
  const current = await tx.admission_offers.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      application_id: scope.applicationId,
      offer_state: 'ISSUED',
    },
    select: { id: true },
  });
  if (!current) return { offerId: null, capacityOutcome: 'NONE' };
  const moved = await tx.admission_offers.updateMany({
    where: {
      id: current.id,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      offer_state: 'ISSUED',
    },
    data: { offer_state: 'WITHDRAWN' },
  });
  if (moved.count !== 1) {
    throw applicationStateConflict(
      'The current offer changed while the application was being withdrawn.',
    );
  }
  const released = await releaseOfferReservation(
    tx,
    audit,
    {
      tenantId: scope.tenantId,
      organizationId: scope.organizationId,
      offerId: current.id,
      actorId: scope.principalId,
    },
    'RELEASED',
    now,
  );
  return {
    offerId: current.id,
    capacityOutcome: released ? 'RELEASED' : 'NONE',
  };
}

export interface WithdrawInTxArgs {
  tenantId: string;
  organizationId: string;
  applicationId: string;
  applicationVersion: number;
  fromState: string;
  principalId: string;
  basis: RespondentAuthorityBasis;
  intentId: string;
  offerId: string | null;
  capacityOutcome: CapacityOutcome;
}

/**
 * Moves the application to WITHDRAWN by compare-and-set on state and version and
 * appends the one withdrawal row with its audit and outbox fact, inside the
 * caller's transaction. Decision, offer, correction and appeal rows are kept as
 * they are (no UPDATE or DELETE of history). Callers settle the current offer
 * and its reservation first.
 */
export async function withdrawApplicationInTx(
  tx: Prisma.TransactionClient,
  audit: AuditService,
  args: WithdrawInTxArgs,
): Promise<StoredWithdrawal> {
  const moved = await tx.admission_applications.updateMany({
    where: {
      id: args.applicationId,
      tenant_id: args.tenantId,
      organization_id: args.organizationId,
      state: args.fromState,
      version: args.applicationVersion,
    },
    data: { state: 'WITHDRAWN', version: { increment: 1 } },
  });
  if (moved.count !== 1) {
    throw applicationStateConflict(
      'The application changed while it was being withdrawn.',
    );
  }
  const row = await tx.admission_withdrawals.create({
    data: {
      tenant_id: args.tenantId,
      organization_id: args.organizationId,
      application_id: args.applicationId,
      withdrawn_by: args.principalId,
      authority_basis: args.basis,
      offer_id: args.offerId,
      capacity_outcome: args.capacityOutcome,
      intent_id: args.intentId,
    },
  });
  await recordAdmissionFact(
    tx,
    audit,
    {
      tenantId: args.tenantId,
      userId: args.principalId,
      action: 'CREATE',
      resourceType: 'AdmissionWithdrawal',
      resourceId: row.id,
      schoolId: args.organizationId,
      changes: {
        application_state: 'WITHDRAWN',
        from_state: args.fromState,
        authority_basis: args.basis,
        capacity_outcome: args.capacityOutcome,
      },
    },
    'ADMISSION_APPLICATION_WITHDRAWN',
  );
  return row as StoredWithdrawal;
}
