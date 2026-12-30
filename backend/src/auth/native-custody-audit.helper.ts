import { UnauthorizedException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { NativeProviderRejection } from './native-provider-revocation-helper';

/**
 * ADR-012 F18 (threat T11): the native custody audit trail.
 *
 * One append-only row in `public.native_session_custody_events` per custody
 * event, written by the caller inside the same transaction as the event's own
 * state change, so the event cannot commit without its row and a rolled-back
 * event leaves none. A refusal has no state change: its row is written in its
 * own transaction after the refused work rolled back.
 *
 * A fact carries ids, a closed event/outcome/actor vocabulary and nothing else.
 * There is deliberately no field for an access token, a refresh token, a
 * revocation capability or its digest (ADR-012 F18 forbids both), a provider
 * session id, a device identifier or request headers.
 */
export type NativeCustodyEvent =
  | 'BIND'
  | 'LOGOUT'
  | 'CAPABILITY_REVOKE'
  | 'DEVICE_SESSION_REVOKE'
  | 'PROVIDER_REVOCATION';
export type NativeCustodyOutcome =
  'ACCEPTED' | 'REJECTED' | 'REPLAY' | 'INDETERMINATE';
/** How the caller proved itself. Never a role label and never authority. */
export type NativeCustodyActor =
  | 'NATIVE_SESSION_HOLDER'
  | 'CAPABILITY_PRESENTER'
  | 'SESSION_OWNER'
  | 'IDENTITY_PROVIDER'
  /** Session ends outside the native routes (native-custody-session-end.helper). */
  | 'TENANT_ADMINISTRATOR'
  | 'SERVER_POLICY';

export interface NativeCustodyFact {
  readonly event: NativeCustodyEvent;
  readonly outcome: NativeCustodyOutcome;
  readonly actor: NativeCustodyActor;
  /** Verified tenant; null for a platform actor or an unverified presenter. */
  readonly tenantId: string | null;
  /** Verified principal; null when the caller is not verified. */
  readonly userId: string | null;
  /** Backend session id (user_sessions.id), as resolved or as presented. */
  readonly sessionId: string | null;
}

type RawWriter = Pick<Prisma.TransactionClient, '$executeRaw'>;
type TransactionRunner = {
  $transaction<T>(
    work: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T>;
};

/** Native principal scope as the verified JWT (or a matched capability) names it. */
export interface NativeCustodyScope {
  readonly userId: string;
  readonly tenantId: string | null;
}

/**
 * Append one custody row inside the caller's transaction. A tenant-bound fact
 * goes to native_session_custody_events (tenant_id NOT NULL); a tenant-less fact
 * (a platform actor, or a refused presenter) goes to the closed-class
 * native_session_custody_unscoped_events (20261202120000, FR-014).
 */
export async function recordNativeCustodyEvent(
  tx: RawWriter,
  fact: NativeCustodyFact,
): Promise<void> {
  if (fact.tenantId === null) {
    await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.native_session_custody_unscoped_events
      (user_id, session_id, event, outcome, actor_class)
    VALUES (${fact.userId}::uuid, ${fact.sessionId}::uuid,
      ${fact.event}, ${fact.outcome}, ${fact.actor})`);
    return;
  }
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.native_session_custody_events
      (tenant_id, user_id, session_id, event, outcome, actor_class)
    VALUES (${fact.tenantId}::uuid, ${fact.userId}::uuid, ${fact.sessionId}::uuid,
      ${fact.event}, ${fact.outcome}, ${fact.actor})`);
}

/** A refusal changes no state, so its row is the whole of its own transaction. */
export function recordNativeCustodyRefusal(
  db: TransactionRunner,
  fact: NativeCustodyFact,
): Promise<void> {
  return db.$transaction((tx) => recordNativeCustodyEvent(tx, fact));
}

/**
 * Runs refusable custody work. When it is refused (the native typed
 * UnauthorizedException), its transaction has already rolled back; the refusal
 * row is written and the same refusal is rethrown unchanged.
 */
export async function withNativeCustodyRefusal<T>(
  db: TransactionRunner,
  work: () => Promise<T>,
  refusal: () => NativeCustodyFact,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof UnauthorizedException)
      await recordNativeCustodyRefusal(db, refusal());
    throw error;
  }
}

/** Bind and logout: the caller holds this native provider session (verified JWT). */
export const holderFact = (
  event: 'BIND' | 'LOGOUT',
  outcome: 'ACCEPTED' | 'REJECTED',
  scope: NativeCustodyScope,
  sessionId: string | null,
): NativeCustodyFact => ({
  event,
  outcome,
  actor: 'NATIVE_SESSION_HOLDER',
  tenantId: scope.tenantId,
  userId: scope.userId,
  sessionId,
});

/**
 * Capability revoke. The scope inside a capability is routing metadata, never
 * authority, until the whole capability hash matched (accepted or replay). A
 * refused presenter is therefore recorded with no tenant and no principal: only
 * the presented session id, never the capability.
 */
export const presenterFact = (
  outcome: 'ACCEPTED' | 'REPLAY',
  scope: NativeCustodyScope,
  sessionId: string,
): NativeCustodyFact => ({
  event: 'CAPABILITY_REVOKE',
  outcome,
  actor: 'CAPABILITY_PRESENTER',
  tenantId: scope.tenantId,
  userId: scope.userId,
  sessionId,
});
export const presenterRefusal = (sessionId: string): NativeCustodyFact => ({
  event: 'CAPABILITY_REVOKE',
  outcome: 'REJECTED',
  actor: 'CAPABILITY_PRESENTER',
  tenantId: null,
  userId: null,
  sessionId,
});

/** The provider's answer to the online logout revoke, as the server observed it. */
export const providerFact = (
  outcome: 'ACCEPTED' | 'REJECTED' | 'INDETERMINATE',
  scope: NativeCustodyScope,
  sessionId: string,
): NativeCustodyFact => ({
  event: 'PROVIDER_REVOCATION',
  outcome,
  actor: 'IDENTITY_PROVIDER',
  tenantId: scope.tenantId,
  userId: scope.userId,
  sessionId,
});

/** Device-session revoke by the session's own principal (portal BFF caller). */
export const ownerFact = (
  outcome: 'ACCEPTED' | 'REJECTED',
  tenantId: string,
  userId: string,
  sessionId: string | null,
): NativeCustodyFact => ({
  event: 'DEVICE_SESSION_REVOKE',
  outcome,
  actor: 'SESSION_OWNER',
  tenantId,
  userId,
  sessionId,
});

/**
 * The online provider revoke failed after the cutoff committed: record whether
 * the provider explicitly rejected the token or the answer was indeterminate.
 * The caller rethrows the provider error unchanged.
 */
export function recordProviderFailure(
  db: TransactionRunner,
  error: unknown,
  scope: NativeCustodyScope,
  sessionId: string,
): Promise<void> {
  const outcome =
    error instanceof NativeProviderRejection ? 'REJECTED' : 'INDETERMINATE';
  return recordNativeCustodyRefusal(
    db,
    providerFact(outcome, scope, sessionId),
  );
}

type Writer = RawWriter;
/** One-line writers for the native service (it is capped at 200 lines). */
export const recordBind = (tx: Writer, s: NativeCustodyScope, id: string) =>
  recordNativeCustodyEvent(tx, holderFact('BIND', 'ACCEPTED', s, id));
export const recordLogout = (tx: Writer, s: NativeCustodyScope, id: string) =>
  recordNativeCustodyEvent(tx, holderFact('LOGOUT', 'ACCEPTED', s, id));
export const recordProviderRevoked = (
  tx: Writer,
  s: NativeCustodyScope,
  id: string,
) => recordNativeCustodyEvent(tx, providerFact('ACCEPTED', s, id));
/** Accepted on first use, REPLAY once consumed; never a second state change. */
export const recordPresented = (
  tx: Writer,
  s: NativeCustodyScope,
  id: string,
  consumed: boolean,
) =>
  recordNativeCustodyEvent(
    tx,
    presenterFact(consumed ? 'REPLAY' : 'ACCEPTED', s, id),
  );
export const bindRefused = (s: NativeCustodyScope, id: string | null) =>
  holderFact('BIND', 'REJECTED', s, id);
export const logoutRefused = (s: NativeCustodyScope, id: string) =>
  holderFact('LOGOUT', 'REJECTED', s, id);
export const recordPresenterRefused = (db: TransactionRunner, id: string) =>
  recordNativeCustodyRefusal(db, presenterRefusal(id));
