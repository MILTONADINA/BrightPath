import {
  ConflictException,
  ForbiddenException,
  HttpException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma, type transport_custody_events } from '@prisma/client';
import { UserRole } from '../auth/roles.decorator';
import {
  TRANSPORT_COPY,
  TRANSPORT_OUTAGE,
  TRANSPORT_REFUSALS,
  type TransportRefusalReason,
  evaluateOutage,
} from '../common/graph-transport-policy-helper';
import { TRANSPORT_OPERATION_ROLES } from './transport-read-organization-scope.helper';

/**
 * BPA-TRANSPORT D3 server primitives (feature 38).
 *
 * Child-custody grade transport operations on top of the pure verdicts of
 * common/graph-transport-policy-helper.ts. Prisma runs as service_role and
 * BYPASSES RLS, so every query below predicates tenant_id and, where the row
 * is school-owned, the leaf organization_id explicitly; a foreign trip,
 * learner, route or incident answers 404 and never reveals existence.
 *
 * Nothing here makes an outbound call: no HTTP client, mail, SMS or push is
 * imported. Recording an incident or an escalation writes rows and an audit
 * entry only (SC-005). Error codes are working labels in the
 * DOMAIN.CATEGORY.SPECIFIC form carried in the exception body; registering
 * them in common/errors/error-codes.ts belongs to feature 53.
 *
 * This file is a helper (uncapped) so the services stay thin delegates.
 */

export type Db = Prisma.TransactionClient;
export type CustodyRow = transport_custody_events;

export interface TransportContext {
  tenantId: string;
  userId: string;
}

export const TRANSPORT_OFFICER_ROLES = TRANSPORT_OPERATION_ROLES;
export const TRANSPORT_OPERATOR_ROLES = [
  ...TRANSPORT_OPERATION_ROLES,
  UserRole.DRIVER,
] as const;
/** School policy lives in tenant_settings (LB-07); BrightPath invents no value. */
export const TRANSPORT_POLICY_CATEGORY = 'transport_policy';

export const logger = new Logger('Transport');

/**
 * Every table and column this module adds ships in ONE migration that
 * `supabase/migrations/` queues but production may not carry yet
 * (INV-CONTRACT-008). Each call path that needs it runs inside
 * `requireAppliedSchema(...TRANSPORT_SCHEMA, ...)`, so a deployment without it
 * answers a 503 that names the migration instead of an opaque 500; there is no
 * substitute for an absent table, so there is no fallback either.
 */
export const BPA_TRANSPORT_MIGRATION = '20261020000100_bpa_transport.sql';
export const TRANSPORT_SCHEMA = [
  'School transport',
  BPA_TRANSPORT_MIGRATION,
] as const;

/**
 * `transport_trips` columns that exist only after the migration. Legacy trip
 * reads and writes project around them (an unprojected read selects every
 * scalar the Prisma model declares) so they keep working on the applied schema.
 */
export const TRANSPORT_TRIPS_UNAPPLIED_OMIT = {
  organization_id: true,
  route_version_id: true,
  intent_id: true,
  intent_digest: true,
} as const;

export const REFUSAL_MESSAGES: Record<TransportRefusalReason, string> = {
  capacity_exceeded: 'This trip has no free seat.',
  consent_required:
    'Guardian custody and consent are required for this assignment.',
  wrong_trip: 'This learner is not assigned to this trip.',
  stale_authority: 'The pickup authority is not current.',
  handover_unverified: 'The recipient could not be verified for release.',
  vehicle_records_incomplete: 'The vehicle records are incomplete.',
  not_boarded: 'This learner has not been recorded as boarded.',
  handover_uncertain_open:
    'An uncertain handover is open and needs a named human resolution.',
  handover_not_open: 'There is no open uncertain handover to resolve.',
  actor_not_authorized: 'This action needs a different authorized person.',
  route_not_published: 'The route has no published version.',
  custody_open:
    'This learner is on board; record the handover before ending the seat.',
};

export const REFUSAL_EXCEPTION = {
  403: ForbiddenException,
  404: NotFoundException,
  409: ConflictException,
} as const;

/** Typed refusal: the code is the discriminator, the text carries no detail. */
export function refusalException(
  reason: TransportRefusalReason,
): HttpException {
  const { status, code } = TRANSPORT_REFUSALS[reason];
  return new REFUSAL_EXCEPTION[status]({
    code,
    message: REFUSAL_MESSAGES[reason],
  });
}

export const intentConflict = (
  message = 'This request id was already used for a different request.',
) => new ConflictException({ code: 'TRANSPORT.INTENT.CONFLICT', message });

/** A request id owned by another school: indistinguishable from an unknown one. */
export const foreignIntent = () => new NotFoundException('Not found');

/** A new request id for a learner already released to someone else: never a silent 200. */
export const releaseRecipientConflict = () =>
  intentConflict(
    'This learner was already released to a different recipient; the recorded handover is unchanged.',
  );

/** A winner we expected to find but cannot: the id belongs to a different request. */
export function orConflict<T>(winner: T | null | undefined): T {
  if (winner === null || winner === undefined) throw intentConflict();
  return winner;
}

/** The refusal reason an exception carries, or null for any other error. */
export function refusalReason(error: unknown): TransportRefusalReason | null {
  if (!(error instanceof HttpException)) return null;
  const body = error.getResponse();
  const code =
    typeof body === 'object' && body !== null && 'code' in body
      ? body.code
      : undefined;
  const reasons = Object.keys(TRANSPORT_REFUSALS) as TransportRefusalReason[];
  return (
    reasons.find((reason) => TRANSPORT_REFUSALS[reason].code === code) ?? null
  );
}

export type CustodyOperation = 'board' | 'alight' | 'incident';
export const OUTAGE_CODES = /^(P1001|P1002|P1008|P1017|P2024|P2028)$/;

/** Connection, pool and timeout failures: the write is NOT confirmed. */
export function isInfrastructureOutage(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientInitializationError ||
    (error instanceof Prisma.PrismaClientKnownRequestError &&
      OUTAGE_CODES.test(error.code))
  );
}

/**
 * FR-008/FR-010: when a custody or incident write cannot be confirmed the
 * answer is 503 with the manual-procedure code and text - never a success and
 * never a custody state the application cannot confirm. Programming errors
 * are not dressed up as outages.
 */
export async function guardOutage<T>(
  operation: CustodyOperation,
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (!isInfrastructureOutage(error)) throw error;
    const view = evaluateOutage({ serverReachable: false, operation });
    throw new ServiceUnavailableException({
      code: TRANSPORT_OUTAGE.code,
      message: view.message ?? TRANSPORT_COPY.notConfirmedManual,
    });
  }
}

export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';
