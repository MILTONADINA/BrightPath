/**
 * BPA-LIBRARY (feature 23) D3 server primitives.
 *
 * Shared infrastructure for the library custody model plus the catalogue
 * (title / copy / licence) and loss operations. Reservations, loans and returns
 * live in library-reservation-cancel.helper.ts and library-return.helper.ts, fines
 * and appeals in library-fine-transitions.helper.ts; all of them are small
 * functions over a PrismaService so the services stay thin.
 *
 * Invariants every function here keeps (CLAUDE.md rules 5 and 8):
 *  - Prisma runs as service_role and bypasses RLS, so EVERY query carries an
 *    explicit tenant predicate and the caller's school predicate; a client
 *    supplied scope is never authority and a foreign id is a uniform 404.
 *  - Every mutation is durable-idempotent (`runLibraryIntent`): a retry with
 *    the same intent returns the first effect; the same intent with another
 *    request is a conflict.
 *  - Every custody change is a compare-and-set on (state, version) that appends
 *    exactly one transition; the loser of a race is kept as CONFLICTED.
 *  - Availability is derived by counting copies; no counter exists.
 */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireTenantId } from '../common/require-tenant-id';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { isTransientTransactionConflict } from '../common/pg-error.util';
import {
  decideCustodyTransition,
  deriveTitleAvailability,
  normalizeCopyIdentifier,
  planCopyRegistration,
  planCopyRetirement,
  planIntentReplay,
  planLicenceTerms,
  planLossCustody,
  planLossRecord,
  planLossReview,
  planTitleRevision,
  type LibraryCustodyEvent,
  type LibraryCustodyState,
  type LibraryLossKind,
  type LibraryTargetKind,
} from '../common/graph-library-policy-helper';
import {
  decodeCreatedAtCursor,
  createdAtCursorArgs,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import {
  libraryRecordScopeWhere,
  resolveLibraryCapabilityScope,
  resolveLibraryWriteOrganization,
} from './library-organization-scope.helper';
import {
  logLibraryDenial,
  logLibraryOutcome,
  type LibraryDenialReason,
} from './library-observability.helper';
import type {
  CreateLibraryTitleDto,
  ListLibraryTitlesQueryDto,
  RecordLibraryLossDto,
  RegisterLibraryCopyDto,
  RegisterLibraryLicenceDto,
  ChangeLibraryLicenceDto,
  RetireLibraryCopyDto,
  ReviewLibraryLossDto,
  ReviseLibraryTitleDto,
} from './dto/library.dto';

/** Actor id recorded for transitions made by the expiry job, not a person. */
export const LIBRARY_SYSTEM_ACTOR_ID = '00000000-0000-0000-0000-000000000000';

/**
 * INV-CONTRACT-008 - shipped code may depend only on the APPLIED schema.
 *
 * Every table this feature adds (and the columns it adds to library_reservations)
 * ships in one migration that is queued, not yet applied to a deployment. Each
 * function that touches that schema runs inside `requireAppliedSchema`, so a
 * deployment that lacks the migration answers a 503 naming it instead of an
 * opaque 500. Drop the guards when the migration joins the applied ledger.
 */
export const LIBRARY_FEATURE =
  'The library catalogue, custody and fine service';
export const LIBRARY_MIGRATION = '20261009002300_bpa_library.sql';

export interface LibraryActor {
  readonly tenantId: string;
  readonly userId: string;
}
export type LibraryTx = Prisma.TransactionClient;
export type LibraryClient = PrismaService | LibraryTx;

/** The verified principal only; nothing about scope is read from a body. */
export function libraryActor(req: {
  user?: { tenant_id?: string; sub?: string };
}): LibraryActor {
  return {
    tenantId: requireTenantId(req.user?.tenant_id),
    userId: req.user?.sub ?? '',
  };
}

export function assertLibraryActor(actor: LibraryActor): void {
  if (!actor.tenantId || !actor.userId) {
    throw new ForbiddenException('Caller identity could not be resolved');
  }
}

export interface LibraryCtx {
  readonly actor: LibraryActor;
  readonly organizationId: string;
  readonly intentId: string;
}

export const libraryConflict = (code: string, message: string) =>
  new ConflictException({ code, message });
export const libraryUnprocessable = (code: string, message: string) =>
  new UnprocessableEntityException({ code, message });

/** Attempts per unit of work when PostgreSQL aborts a transaction as a deadlock victim. */
export const LIBRARY_TRANSACTION_ATTEMPTS = 2;
export const libraryRetryLater = () =>
  new ServiceUnavailableException({
    code: 'LIBRARY.TRANSACTION.RETRY',
    message:
      'The desk was busy and nothing was recorded. Try again with the same request.',
  });

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

// Redacted operational signals live in library-observability.helper.ts.
export { logLibraryOutcome };

/**
 * The uniform not-found for an id outside the caller's tenant, school or
 * standing. It is counted and logged without the id (FR-001: a redacted denial
 * log), and answers exactly like a record that does not exist.
 */
export function libraryNotFound(
  operation: string,
  actor: LibraryActor,
  message: string,
  reason: LibraryDenialReason = 'SCOPE_MISS',
  /**
   * The caller's own school, once a record has been found inside their authority.
   * A miss BEFORE that point names no school: the request resolved to nothing the
   * caller may see. A miss AFTER it (the row vanished or changed inside the
   * transaction) names the school, so the two are told apart in the denial count.
   */
  organizationId?: string,
): NotFoundException {
  logLibraryDenial(operation, reason, actor.tenantId, organizationId);
  return new NotFoundException(message);
}

// ---------------------------------------------------------------------------
// Durable intents.
// ---------------------------------------------------------------------------

export type LibraryWork<T> =
  /** `outcome` names a non-default result for the operational signal (e.g. a duplicate return). */
  | { kind: 'OK'; value: T; resultRef: string; outcome?: string }
  | { kind: 'CONFLICT'; code: string; message: string };

export const libraryOk = <T>(
  value: T,
  resultRef: string,
  outcome?: string,
): LibraryWork<T> => ({
  kind: 'OK',
  value,
  resultRef,
  ...(outcome === undefined ? {} : { outcome }),
});
export const libraryLost = (
  code: string,
  message: string,
): LibraryWork<never> => ({
  kind: 'CONFLICT',
  code,
  message,
});

const CONFLICT_REPLAY_MESSAGE =
  'This request lost to an earlier change. The attempt was kept for review.';

export interface LibraryIntentRun<T> {
  /** The first outcome of this intent, or null when it has not been seen. */
  replay(): Promise<T | null>;
  /** Execute the effect and its intent row in one transaction. */
  run(work: (tx: LibraryTx) => Promise<LibraryWork<T>>): Promise<T>;
}

/**
 * Bind one effectful mutation to its (tenant, intent) so it happens at most
 * once.
 *
 * Call `replay()` BEFORE any state-dependent check: a retry must return the
 * first outcome (the same entity, or the same conflict) even when the state it
 * was decided against has since changed - a registered copy exists now, a
 * headroom is spent, an appeal window has closed. A second request that reuses
 * the intent with different content, another actor or another operation is a
 * conflict, never a second effect. The intent row is written in the same
 * transaction as the effect, so one cannot exist without the other.
 */
export function libraryIntent<T>(
  prisma: PrismaService,
  ctx: LibraryCtx & { operation: string; input: unknown },
  load: (client: PrismaService, resultRef: string) => Promise<T>,
): LibraryIntentRun<T> {
  const tenantId = ctx.actor.tenantId;
  const digest = idempotencyFingerprint('brightpath-library-intent-v1', {
    operation: ctx.operation,
    organizationId: ctx.organizationId,
    input: ctx.input,
  });
  const incoming = {
    operation: ctx.operation,
    actorId: ctx.actor.userId,
    digest,
  };
  const key = { tenant_id: tenantId, intent_id: ctx.intentId };

  const replay = (): Promise<T | null> => {
    return requireAppliedSchema(
      LIBRARY_FEATURE,
      LIBRARY_MIGRATION,
      async () => {
        const existing = await prisma.library_intents.findFirst({ where: key });
        if (!existing) return null;
        const plan = planIntentReplay(
          {
            operation: existing.operation,
            actorId: existing.actor_id,
            digest: existing.digest,
            resultId: existing.result_ref,
          },
          incoming,
        );
        if (plan.action !== 'REPLAY') {
          throw libraryConflict(
            'LIBRARY.INTENT.REUSED',
            'This intent was already used for a different request.',
          );
        }
        if (existing.outcome === 'CONFLICT') {
          throw libraryConflict(
            existing.reason ?? 'LIBRARY.CUSTODY.CONFLICT',
            CONFLICT_REPLAY_MESSAGE,
          );
        }
        if (!existing.result_ref) {
          throw libraryConflict(
            'LIBRARY.INTENT.IN_PROGRESS',
            'This request is still being processed.',
          );
        }
        return load(prisma, existing.result_ref);
      },
    );
  };

  const run = (
    work: (tx: LibraryTx) => Promise<LibraryWork<T>>,
  ): Promise<T> => {
    return requireAppliedSchema(
      LIBRARY_FEATURE,
      LIBRARY_MIGRATION,
      async () => {
        let outcome: LibraryWork<T>;
        for (let attempt = 1; ; attempt += 1) {
          try {
            outcome = await prisma.$transaction(async (tx) => {
              await tx.library_intents.create({
                data: {
                  tenant_id: tenantId,
                  organization_id: ctx.organizationId,
                  intent_id: ctx.intentId,
                  operation: ctx.operation,
                  actor_id: ctx.actor.userId,
                  digest,
                },
              });
              const result = await work(tx);
              await tx.library_intents.updateMany({
                where: key,
                data: {
                  outcome: result.kind,
                  result_ref: result.kind === 'OK' ? result.resultRef : null,
                  reason: result.kind === 'CONFLICT' ? result.code : null,
                  updated_at: new Date(),
                },
              });
              return result;
            });
            break;
          } catch (error) {
            if (isUniqueViolation(error)) {
              // A concurrent request with the same intent committed first.
              const raced = await replay();
              if (raced !== null) return raced;
              throw error;
            }
            if (!isTransientTransactionConflict(error)) throw error;
            // PostgreSQL broke a deadlock (or a serialization conflict) by
            // aborting THIS transaction: it left no effect, so the unit of work
            // is re-run once; a second abort is surfaced as retryable.
            if (attempt >= LIBRARY_TRANSACTION_ATTEMPTS) {
              logLibraryOutcome(
                ctx.operation,
                'retry_exhausted',
                ctx.actor,
                ctx.organizationId,
              );
              throw libraryRetryLater();
            }
            logLibraryOutcome(
              ctx.operation,
              'retried',
              ctx.actor,
              ctx.organizationId,
            );
          }
        }
        if (outcome.kind === 'CONFLICT') {
          logLibraryOutcome(
            ctx.operation,
            'conflicted',
            ctx.actor,
            ctx.organizationId,
          );
          throw libraryConflict(outcome.code, outcome.message);
        }
        logLibraryOutcome(
          ctx.operation,
          outcome.outcome ?? 'ok',
          ctx.actor,
          ctx.organizationId,
        );
        return outcome.value;
      },
    );
  };

  return { replay, run };
}

/** Replay-then-run for operations that have no state-dependent pre-check. */
export async function runLibraryIntent<T>(
  prisma: PrismaService,
  ctx: LibraryCtx & { operation: string; input: unknown },
  work: (tx: LibraryTx) => Promise<LibraryWork<T>>,
  load: (client: PrismaService, resultRef: string) => Promise<T>,
): Promise<T> {
  const intent = libraryIntent(prisma, ctx, load);
  const first = await intent.replay();
  return first !== null ? first : intent.run(work);
}

/** The audit fact is written in the effect's own transaction (BP-AUDIT-ATOMICITY-001). */
export async function appendLibraryAudit(
  tx: LibraryTx,
  ctx: LibraryCtx,
  action: string,
  resourceType: string,
  resourceId: string,
  extra: Record<string, string | number | boolean | null> = {},
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: ctx.actor.tenantId,
      // The expiry job acts as the system, which is not a user row.
      user_id:
        ctx.actor.userId === LIBRARY_SYSTEM_ACTOR_ID ? null : ctx.actor.userId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      changes: {
        organization_id: ctx.organizationId,
        intent_id: ctx.intentId,
        ...extra,
      },
      status: 'success',
    },
  });
}

// ---------------------------------------------------------------------------
// Custody: compare-and-set transitions that append exactly one fact.
// ---------------------------------------------------------------------------

interface TransitionFact {
  targetKind: LibraryTargetKind;
  targetId: string;
  event: LibraryCustodyEvent;
  from: string | null;
  to: string;
  expectedVersion: number | null;
  resultingVersion: number | null;
  reason?: string;
  reference?: { kind: string; id: string };
}

function appendTransition(
  tx: LibraryTx,
  ctx: LibraryCtx,
  fact: TransitionFact,
): Promise<void> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    await tx.library_custody_transitions.create({
      data: {
        tenant_id: ctx.actor.tenantId,
        organization_id: ctx.organizationId,
        target_kind: fact.targetKind,
        target_id: fact.targetId,
        event: fact.event,
        from_state: fact.from,
        to_state: fact.to,
        outcome: fact.resultingVersion === null ? 'CONFLICTED' : 'COMMITTED',
        reason: fact.reason ?? null,
        expected_version: fact.expectedVersion,
        resulting_version: fact.resultingVersion,
        intent_id: ctx.intentId,
        actor_id: ctx.actor.userId,
        reference_kind: fact.reference?.kind ?? null,
        reference_id: fact.reference?.id ?? null,
      },
    });
  });
}

export interface CopyRow {
  id: string;
  organization_id: string;
  title_id: string;
  custody_state: string;
  version: number;
}

/** Move a copy only if it is still in one of `from` at exactly `copy.version`. */
export function casCopyTransition(
  tx: LibraryTx,
  ctx: LibraryCtx,
  args: {
    copy: CopyRow;
    event: Exclude<LibraryCustodyEvent, 'REGISTER'>;
    from: readonly LibraryCustodyState[];
    to: LibraryCustodyState;
    reference?: { kind: string; id: string };
    data?: Prisma.library_copiesUpdateManyMutationInput;
  },
): Promise<boolean> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const moved = await tx.library_copies.updateMany({
      where: {
        id: args.copy.id,
        tenant_id: ctx.actor.tenantId,
        organization_id: ctx.organizationId,
        version: args.copy.version,
        custody_state: { in: [...args.from] },
      },
      data: {
        custody_state: args.to,
        version: { increment: 1 },
        updated_at: new Date(),
        ...(args.data ?? {}),
      },
    });
    if (moved.count === 0) return false;
    await appendTransition(tx, ctx, {
      targetKind: 'COPY',
      targetId: args.copy.id,
      event: args.event,
      from: args.copy.custody_state,
      to: args.to,
      expectedVersion: args.copy.version,
      resultingVersion: args.copy.version + 1,
      reference: args.reference,
    });
    return true;
  });
}

/** A licence seat is claimed or released by moving the licence version. */
export function casLicenceVersion(
  tx: LibraryTx,
  ctx: LibraryCtx,
  args: {
    licence: { id: string; version: number };
    event: 'RESERVE' | 'RELEASE';
    reference?: { kind: string; id: string };
  },
): Promise<boolean> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const moved = await tx.library_licences.updateMany({
      where: {
        id: args.licence.id,
        tenant_id: ctx.actor.tenantId,
        organization_id: ctx.organizationId,
        version: args.licence.version,
      },
      data: { version: { increment: 1 }, updated_at: new Date() },
    });
    if (moved.count === 0) return false;
    await appendTransition(tx, ctx, {
      targetKind: 'LICENCE',
      targetId: args.licence.id,
      event: args.event,
      from: args.event === 'RESERVE' ? 'AVAILABLE' : 'RESERVED',
      to: args.event === 'RESERVE' ? 'RESERVED' : 'AVAILABLE',
      expectedVersion: args.licence.version,
      resultingVersion: args.licence.version + 1,
      reference: args.reference,
    });
    return true;
  });
}

/** Keep a losing claim, with its reason, as a CONFLICTED transition. */
export async function recordCustodyConflict(
  tx: LibraryTx,
  ctx: LibraryCtx,
  args: {
    targetKind: LibraryTargetKind;
    targetId: string;
    event: Exclude<LibraryCustodyEvent, 'REGISTER'>;
    seenState: string;
    wantedState: string;
    expectedVersion: number | null;
    reason: string;
    reference?: { kind: string; id: string };
  },
): Promise<void> {
  await appendTransition(tx, ctx, {
    targetKind: args.targetKind,
    targetId: args.targetId,
    event: args.event,
    from: args.seenState,
    to: args.wantedState,
    expectedVersion: args.expectedVersion,
    resultingVersion: null,
    reason: args.reason,
    reference: args.reference,
  });
}

export const COPY_UNAVAILABLE_MESSAGE =
  'This copy was just taken by someone else. We kept your request so a librarian can help.';

// ---------------------------------------------------------------------------
// Availability: derived by counting, never stored.
// ---------------------------------------------------------------------------

/** Page and stop sizes of the lapsed-hold scan (see `lapsedHoldsByTitle`). */
const LAPSED_HOLD_PAGE = 500;
const LAPSED_HOLD_SCAN_CAP = 5_000;

/**
 * How many RESERVED copies of each title hold only a reservation whose time has
 * passed. Expiry releases capacity (FR-019) but the release is a write that the
 * sweep, or the next claim on that copy, performs; until then the copy is free for
 * lending, so the catalogue must not show it as reserved. This is a read: it
 * writes nothing. The scan is bounded by the page's live holds and stops at a cap,
 * beyond which the remainder stays RESERVED (it is never shown as available wrongly).
 */
function lapsedHoldsByTitle(
  client: LibraryClient,
  tenantId: string,
  scopeWhere: Prisma.library_copiesWhereInput,
  titleIds: readonly string[],
  now: Date,
): Promise<Map<string, number>> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const lapsed = new Map<string, number>();
    let after: string | undefined;
    for (let scanned = 0; scanned < LAPSED_HOLD_SCAN_CAP;) {
      const copies = await client.library_copies.findMany({
        where: {
          tenant_id: tenantId,
          ...scopeWhere,
          title_id: { in: [...titleIds] },
          custody_state: 'RESERVED',
        },
        select: { id: true, title_id: true },
        orderBy: { id: 'asc' },
        take: LAPSED_HOLD_PAGE,
        ...(after ? { cursor: { id: after }, skip: 1 } : {}),
      });
      if (copies.length === 0) break;
      const expired = await client.library_reservations.findMany({
        where: {
          tenant_id: tenantId,
          ...(scopeWhere as Prisma.library_reservationsWhereInput),
          target_kind: 'COPY',
          status: 'active',
          expiry_date: { lte: now },
          target_id: { in: copies.map((copy) => copy.id) },
        },
        select: { target_id: true },
        take: copies.length,
      });
      const lapsedCopies = new Set(expired.map((row) => row.target_id));
      for (const copy of copies) {
        if (lapsedCopies.has(copy.id)) {
          lapsed.set(copy.title_id, (lapsed.get(copy.title_id) ?? 0) + 1);
        }
      }
      scanned += copies.length;
      if (copies.length < LAPSED_HOLD_PAGE) break;
      after = copies[copies.length - 1].id;
    }
    return lapsed;
  });
}

export function readTitleAvailability(
  client: LibraryClient,
  tenantId: string,
  scopeWhere: Prisma.library_copiesWhereInput,
  titleIds: readonly string[],
  now: Date = new Date(),
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const result = new Map<
      string,
      ReturnType<typeof deriveTitleAvailability>
    >();
    if (titleIds.length === 0) return result;
    const groups = await client.library_copies.groupBy({
      by: ['title_id', 'custody_state'],
      where: {
        tenant_id: tenantId,
        ...scopeWhere,
        title_id: { in: [...titleIds] },
      },
      _count: { _all: true },
    });
    const counts = new Map<
      string,
      Partial<Record<LibraryCustodyState, number>>
    >();
    for (const group of groups) {
      const forTitle = counts.get(group.title_id) ?? {};
      forTitle[group.custody_state as LibraryCustodyState] = group._count._all;
      counts.set(group.title_id, forTitle);
    }
    const lapsed = counts.size
      ? await lapsedHoldsByTitle(client, tenantId, scopeWhere, titleIds, now)
      : new Map<string, number>();
    for (const titleId of titleIds) {
      result.set(
        titleId,
        deriveTitleAvailability(
          counts.get(titleId) ?? {},
          lapsed.get(titleId) ?? 0,
        ),
      );
    }
    return result;
  });
}

// ---------------------------------------------------------------------------
// Views: explicit projections, no internal columns (intent ids, actor ids).
// ---------------------------------------------------------------------------

const iso = (value: Date | null): string | null =>
  value === null ? null : value.toISOString();

export function viewLibraryTitle(row: {
  id: string;
  organization_id: string;
  title: string;
  author: string | null;
  isbn: string | null;
  publisher: string | null;
  publication_year: number | null;
  edition: string | null;
  category: string;
  subject: string | null;
  language: string;
  version: number;
  created_at: Date;
  updated_at: Date;
}) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    title: row.title,
    author: row.author,
    isbn: row.isbn,
    publisher: row.publisher,
    publication_year: row.publication_year,
    edition: row.edition,
    category: row.category,
    subject: row.subject,
    language: row.language,
    version: row.version,
    created_at: row.created_at.toISOString(),
    updated_at: row.updated_at.toISOString(),
  };
}

export function viewLibraryCopy(row: {
  id: string;
  organization_id: string;
  title_id: string;
  copy_identifier: string;
  condition: string;
  shelf_location: string | null;
  custody_state: string;
  version: number;
  retired_at: Date | null;
  created_at: Date;
}) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    title_id: row.title_id,
    copy_identifier: row.copy_identifier,
    condition: row.condition,
    shelf_location: row.shelf_location,
    custody_state: row.custody_state,
    version: row.version,
    retired_at: iso(row.retired_at),
    created_at: row.created_at.toISOString(),
  };
}

export function viewLibraryLicence(row: {
  id: string;
  organization_id: string;
  title_id: string;
  entitlement_ref: string;
  concurrency_limit: number;
  expires_at: Date;
  version: number;
}) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    title_id: row.title_id,
    entitlement_ref: row.entitlement_ref,
    concurrency_limit: row.concurrency_limit,
    expires_at: row.expires_at.toISOString(),
    version: row.version,
  };
}

// ---------------------------------------------------------------------------
// Titles (BP-LIBRARY-CATALOGUE-001): bibliographic fields only.
// ---------------------------------------------------------------------------

function titleNotFound(): NotFoundException {
  return new NotFoundException('Title not found');
}

function readTitle(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  id: string,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const row = await client.library_titles.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
    });
    if (!row) throw titleNotFound();
    return viewLibraryTitle(row);
  });
}

export function createLibraryTitle(
  prisma: PrismaService,
  actor: LibraryActor,
  dto: CreateLibraryTitleDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const organizationId = await resolveLibraryWriteOrganization(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.catalogue.write',
      dto.organization_id,
    );
    const { intent_id, organization_id: _requested, ...fields } = dto;
    const ctx = { actor, organizationId, intentId: intent_id };
    return runLibraryIntent(
      prisma,
      { ...ctx, operation: 'library.title.create', input: fields },
      async (tx) => {
        const row = await tx.library_titles.create({
          data: {
            ...fields,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            created_by: actor.userId,
            updated_by: actor.userId,
          },
        });
        await appendLibraryAudit(
          tx,
          ctx,
          'library.title.revised',
          'library_title',
          row.id,
          { change: 'created' },
        );
        return libraryOk(viewLibraryTitle(row), row.id);
      },
      (client, id) => readTitle(client, actor.tenantId, organizationId, id),
    );
  });
}

export function reviseLibraryTitle(
  prisma: PrismaService,
  actor: LibraryActor,
  titleId: string,
  dto: ReviseLibraryTitleDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.catalogue.write',
    );
    const found = await prisma.library_titles.findFirst({
      where: {
        id: titleId,
        tenant_id: actor.tenantId,
        ...libraryRecordScopeWhere<Prisma.library_titlesWhereInput>(scope),
      },
      select: { id: true, organization_id: true },
    });
    if (!found) {
      throw libraryNotFound('library.title.revise', actor, 'Title not found');
    }
    const { intent_id, expected_version, ...patch } = dto;
    const plan = planTitleRevision(patch);
    if (!plan.ok) {
      throw new BadRequestException({
        code: `LIBRARY.TITLE.${plan.reason}`,
        message: 'A title revision may change bibliographic fields only.',
        forbidden: plan.forbidden,
      });
    }
    const organizationId = found.organization_id;
    const ctx = { actor, organizationId, intentId: intent_id };
    const data: Prisma.library_titlesUpdateManyMutationInput = {};
    for (const field of plan.fields) {
      (data as Record<string, unknown>)[field] = (
        patch as Record<string, unknown>
      )[field];
    }
    return runLibraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.title.revise',
        input: { titleId, expected_version, patch },
      },
      async (tx) => {
        // Writes bibliographic columns of ONE library_titles row; no copy,
        // licence, loan or reservation row is touched (FR-011).
        const moved = await tx.library_titles.updateMany({
          where: {
            id: titleId,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            version: expected_version,
          },
          data: {
            ...data,
            version: { increment: 1 },
            updated_by: actor.userId,
            updated_at: new Date(),
          },
        });
        if (moved.count === 0) {
          return libraryLost(
            'LIBRARY.TITLE.VERSION_STALE',
            'This title changed since you opened it. Reload it and apply your edit again.',
          );
        }
        await appendLibraryAudit(
          tx,
          ctx,
          'library.title.revised',
          'library_title',
          titleId,
          { change: 'revised' },
        );
        return libraryOk(
          await readTitle(tx, actor.tenantId, organizationId, titleId),
          titleId,
        );
      },
      (client, id) => readTitle(client, actor.tenantId, organizationId, id),
    );
  });
}

/** Cursor-paged catalogue with availability derived from copy custody states. */
export function listLibraryTitles(
  prisma: PrismaService,
  actor: LibraryActor,
  query: ListLibraryTitlesQueryDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.reserve',
    );
    const limit = query.limit ?? 25;
    const search = query.search?.trim();
    const where: Prisma.library_titlesWhereInput = {
      tenant_id: actor.tenantId,
      ...libraryRecordScopeWhere<Prisma.library_titlesWhereInput>(scope),
      ...(query.category ? { category: query.category } : {}),
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: 'insensitive' } },
              { author: { contains: search, mode: 'insensitive' } },
              { isbn: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const rows = await prisma.library_titles.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...createdAtCursorArgs(decodeCreatedAtCursor(query.cursor)),
    });
    const total = await prisma.library_titles.count({ where });
    const page = toCursorPage(rows, limit, total);
    const availability = await readTitleAvailability(
      prisma,
      actor.tenantId,
      libraryRecordScopeWhere<Prisma.library_copiesWhereInput>(scope),
      page.data.map((row) => row.id),
    );
    const toView = (row: (typeof rows)[number]) => {
      const derived = availability.get(row.id) ?? deriveTitleAvailability({});
      return {
        ...viewLibraryTitle(row),
        availability: {
          available: derived.available,
          reserved: derived.reserved,
          on_loan: derived.onLoan,
          lost: derived.lost,
          retired: derived.retired,
          circulating: derived.circulating,
        },
      };
    };
    return { data: page.data.map(toView), meta: page.meta };
  });
}

// ---------------------------------------------------------------------------
// Copies (BP-LIBRARY-COPY-REGISTER-001).
// ---------------------------------------------------------------------------

function copyNotFound(): NotFoundException {
  return new NotFoundException('Copy not found');
}

function readCopy(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  id: string,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const row = await client.library_copies.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
    });
    if (!row) throw copyNotFound();
    return viewLibraryCopy(row);
  });
}

export function registerLibraryCopy(
  prisma: PrismaService,
  actor: LibraryActor,
  dto: RegisterLibraryCopyDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const organizationId = await resolveLibraryWriteOrganization(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.copy.write',
      dto.organization_id,
    );
    const identifier = normalizeCopyIdentifier(dto.copy_identifier);
    if (identifier === null) {
      throw new BadRequestException({
        code: 'LIBRARY.COPY.IDENTIFIER_INVALID',
        message: 'A copy identifier uses letters, digits and . _ / - only.',
      });
    }
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    const intent = libraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.copy.register',
        input: {
          title_id: dto.title_id,
          identifier,
          condition: dto.condition,
          shelf: dto.shelf_location,
        },
      },
      (client, id) => readCopy(client, actor.tenantId, organizationId, id),
    );
    // A retry returns the copy it created, not a duplicate-identifier refusal.
    const first = await intent.replay();
    if (first !== null) return first;
    // The title is looked up inside the caller's school only: a sibling-school
    // title is indistinguishable from a missing one (uniform not-found).
    const title = await prisma.library_titles.findFirst({
      where: {
        id: dto.title_id,
        tenant_id: actor.tenantId,
        organization_id: organizationId,
      },
      select: { organization_id: true },
    });
    const existing = await prisma.library_copies.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: organizationId,
        copy_identifier: identifier,
      },
      select: { id: true },
    });
    const plan = planCopyRegistration({
      callerOrganizationId: organizationId,
      requestedOrganizationId: dto.organization_id,
      titleOrganizationId: title?.organization_id ?? null,
      identifier,
      existingIdentifiers: new Set(existing ? [identifier] : []),
    });
    if (!plan.ok) {
      if (plan.reason === 'DUPLICATE_IDENTIFIER')
        throw duplicateCopyIdentifier();
      throw libraryNotFound('library.copy.register', actor, 'Title not found');
    }
    try {
      return await intent.run(async (tx) => {
        const row = await tx.library_copies.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            title_id: dto.title_id,
            copy_identifier: identifier,
            condition: dto.condition ?? 'good',
            shelf_location: dto.shelf_location,
            custody_state: 'AVAILABLE',
            version: 1,
            created_by: actor.userId,
          },
        });
        await appendTransition(tx, ctx, {
          targetKind: 'COPY',
          targetId: row.id,
          event: 'REGISTER',
          from: null,
          to: 'AVAILABLE',
          expectedVersion: null,
          resultingVersion: 1,
        });
        await appendLibraryAudit(
          tx,
          ctx,
          'library.copy.registered',
          'library_copy',
          row.id,
        );
        return libraryOk(viewLibraryCopy(row), row.id);
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw duplicateCopyIdentifier();
      throw error;
    }
  });
}

const duplicateCopyIdentifier = () =>
  libraryConflict(
    'LIBRARY.COPY.DUPLICATE_IDENTIFIER',
    'A copy with this identifier already exists in this school.',
  );

const RETIRE_REFUSALS = {
  ALREADY_RETIRED: 'This copy is already retired.',
  OPEN_LOAN:
    'This copy is on loan. Record the return or the loss first, then retire it.',
  RESERVED:
    'This copy is reserved. Cancel the reservation first, then retire it.',
} as const;

export function retireLibraryCopy(
  prisma: PrismaService,
  actor: LibraryActor,
  copyId: string,
  dto: RetireLibraryCopyDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.copy.write',
    );
    const found = await prisma.library_copies.findFirst({
      where: {
        id: copyId,
        tenant_id: actor.tenantId,
        ...libraryRecordScopeWhere<Prisma.library_copiesWhereInput>(scope),
      },
      select: { organization_id: true },
    });
    if (!found) {
      throw libraryNotFound('library.copy.retire', actor, 'Copy not found');
    }
    const organizationId = found.organization_id;
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    return runLibraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.copy.retire',
        input: {
          copyId,
          expected_version: dto.expected_version,
          reason: dto.reason,
        },
      },
      async (tx) => {
        const copy = await tx.library_copies.findFirst({
          where: {
            id: copyId,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
          },
        });
        if (!copy) {
          throw libraryNotFound(
            'library.copy.retire',
            actor,
            'Copy not found',
            'SCOPE_MISS',
            organizationId,
          );
        }
        // The open-loan check and the retirement are one transaction (FR-012).
        const openLoan = await tx.library_loans.findFirst({
          where: {
            copy_id: copyId,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            returned_at: null,
          },
          select: { id: true },
        });
        const plan = planCopyRetirement({
          custodyState: copy.custody_state as LibraryCustodyState,
          hasOpenLoan: openLoan !== null,
        });
        if (!plan.ok) {
          return libraryLost(
            `LIBRARY.COPY.${plan.reason}`,
            RETIRE_REFUSALS[plan.reason],
          );
        }
        const decision = decideCustodyTransition(
          {
            state: copy.custody_state as LibraryCustodyState,
            version: copy.version,
          },
          { event: 'RETIRE', expectedVersion: dto.expected_version },
        );
        const applied =
          decision.outcome === 'APPLY' &&
          (await casCopyTransition(tx, ctx, {
            copy,
            event: 'RETIRE',
            from: [plan.from],
            to: 'RETIRED',
            data: { retired_at: new Date() },
          }));
        if (!applied) {
          await recordCustodyConflict(tx, ctx, {
            targetKind: 'COPY',
            targetId: copyId,
            event: 'RETIRE',
            seenState: copy.custody_state,
            wantedState: 'RETIRED',
            expectedVersion: dto.expected_version,
            reason: 'VERSION_STALE',
          });
          return libraryLost(
            'LIBRARY.CUSTODY.VERSION_STALE',
            'This copy changed since you opened it. Reload it and try again.',
          );
        }
        await appendLibraryAudit(
          tx,
          ctx,
          'library.copy.retired',
          'library_copy',
          copyId,
        );
        return libraryOk(
          await readCopy(tx, actor.tenantId, organizationId, copyId),
          copyId,
        );
      },
      (client, id) => readCopy(client, actor.tenantId, organizationId, id),
    );
  });
}

// ---------------------------------------------------------------------------
// Licences (BP-LIBRARY-LICENCE-REGISTER-001).
// ---------------------------------------------------------------------------

const LICENCE_REFUSALS = {
  ENTITLEMENT_REQUIRED: 'A licence needs its entitlement reference.',
  LIMIT_NOT_POSITIVE: 'A licence needs a concurrency limit of at least one.',
  EXPIRY_NOT_FUTURE: 'A licence must expire in the future.',
} as const;

function licenceNotFound(): NotFoundException {
  return new NotFoundException('Licence not found');
}

function readLicence(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  id: string,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const row = await client.library_licences.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
    });
    if (!row) throw licenceNotFound();
    return viewLibraryLicence(row);
  });
}

export function registerLibraryLicence(
  prisma: PrismaService,
  actor: LibraryActor,
  dto: RegisterLibraryLicenceDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const organizationId = await resolveLibraryWriteOrganization(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.licence.write',
      dto.organization_id,
    );
    const expiresAt = new Date(dto.expires_at);
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    const intent = libraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.licence.register',
        input: {
          title_id: dto.title_id,
          entitlement_ref: dto.entitlement_ref,
          concurrency_limit: dto.concurrency_limit,
          expires_at: dto.expires_at,
        },
      },
      (client, id) => readLicence(client, actor.tenantId, organizationId, id),
    );
    const first = await intent.replay();
    if (first !== null) return first;
    const title = await prisma.library_titles.findFirst({
      where: {
        id: dto.title_id,
        tenant_id: actor.tenantId,
        organization_id: organizationId,
      },
      select: { id: true },
    });
    if (!title) {
      throw libraryNotFound(
        'library.licence.register',
        actor,
        'Title not found',
      );
    }
    const terms = planLicenceTerms({
      entitlementRef: dto.entitlement_ref,
      concurrencyLimit: dto.concurrency_limit,
      expiresAt,
      now: new Date(),
    });
    if (!terms.ok) {
      throw libraryUnprocessable(
        `LIBRARY.LICENCE.${terms.reason}`,
        LICENCE_REFUSALS[terms.reason],
      );
    }
    return intent.run(async (tx) => {
      const row = await tx.library_licences.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          title_id: dto.title_id,
          entitlement_ref: dto.entitlement_ref.trim(),
          concurrency_limit: dto.concurrency_limit,
          expires_at: expiresAt,
          created_by: actor.userId,
        },
      });
      await appendLibraryAudit(
        tx,
        ctx,
        'library.licence.registered',
        'library_licence',
        row.id,
      );
      return libraryOk(viewLibraryLicence(row), row.id);
    });
  });
}

export function changeLibraryLicence(
  prisma: PrismaService,
  actor: LibraryActor,
  licenceId: string,
  dto: ChangeLibraryLicenceDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.licence.write',
    );
    const found = await prisma.library_licences.findFirst({
      where: {
        id: licenceId,
        tenant_id: actor.tenantId,
        ...libraryRecordScopeWhere<Prisma.library_licencesWhereInput>(scope),
      },
    });
    if (!found) {
      throw libraryNotFound(
        'library.licence.change',
        actor,
        'Licence not found',
      );
    }
    const organizationId = found.organization_id;
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    const intent = libraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.licence.change',
        input: {
          licenceId,
          expected_version: dto.expected_version,
          entitlement_ref: dto.entitlement_ref,
          concurrency_limit: dto.concurrency_limit,
          expires_at: dto.expires_at,
        },
      },
      (client, id) => readLicence(client, actor.tenantId, organizationId, id),
    );
    const first = await intent.replay();
    if (first !== null) return first;
    const next = {
      entitlement_ref: dto.entitlement_ref?.trim() ?? found.entitlement_ref,
      concurrency_limit: dto.concurrency_limit ?? found.concurrency_limit,
      expires_at: dto.expires_at ? new Date(dto.expires_at) : found.expires_at,
    };
    const terms = planLicenceTerms({
      entitlementRef: next.entitlement_ref,
      concurrencyLimit: next.concurrency_limit,
      expiresAt: next.expires_at,
      now: new Date(),
    });
    if (!terms.ok) {
      throw libraryUnprocessable(
        `LIBRARY.LICENCE.${terms.reason}`,
        LICENCE_REFUSALS[terms.reason],
      );
    }
    return intent.run(async (tx) => {
      const moved = await tx.library_licences.updateMany({
        where: {
          id: licenceId,
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          version: dto.expected_version,
        },
        data: { ...next, version: { increment: 1 }, updated_at: new Date() },
      });
      if (moved.count === 0) {
        return libraryLost(
          'LIBRARY.CUSTODY.VERSION_STALE',
          'This licence changed since you opened it. Reload it and try again.',
        );
      }
      await appendLibraryAudit(
        tx,
        ctx,
        'library.licence.changed',
        'library_licence',
        licenceId,
      );
      return libraryOk(
        await readLicence(tx, actor.tenantId, organizationId, licenceId),
        licenceId,
      );
    });
  });
}

// ---------------------------------------------------------------------------
// Losses (BP-LIBRARY-LOSS-001): an explicit human fact, versioned, never inferred.
// ---------------------------------------------------------------------------

function lossNotFound(): NotFoundException {
  return new NotFoundException('Loss record not found');
}

function readLoss(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  id: string,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const loss = await client.library_losses.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
    });
    if (!loss) throw lossNotFound();
    const versions = await client.library_loss_versions.findMany({
      where: {
        loss_id: id,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
      orderBy: { version: 'asc' },
      take: 100,
    });
    return {
      id: loss.id,
      organization_id: loss.organization_id,
      copy_id: loss.copy_id,
      loan_id: loss.loan_id,
      latest_version: loss.latest_version,
      state: loss.state,
      versions: versions.map((v) => ({
        version: v.version,
        kind: v.kind,
        notes: v.notes,
        recorded_by: v.recorded_by,
        reviewed_by: v.reviewed_by,
        supersedes_version: v.supersedes_version,
      })),
    };
  });
}

export function recordLibraryLoss(
  prisma: PrismaService,
  actor: LibraryActor,
  dto: RecordLibraryLossDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.loss.record',
    );
    const found = await prisma.library_copies.findFirst({
      where: {
        id: dto.copy_id,
        tenant_id: actor.tenantId,
        ...libraryRecordScopeWhere<Prisma.library_copiesWhereInput>(scope),
      },
      select: { organization_id: true },
    });
    if (!found) {
      throw libraryNotFound('library.loss.record', actor, 'Copy not found');
    }
    // A loss is only ever recorded by this explicit human operation: no job, due
    // date or missing return reaches this function; the kernel decision below is
    // the gate that refuses every other trigger (FR-018).
    const recording = planLossRecord({
      trigger: 'HUMAN_OPERATION',
      kind: dto.kind,
    });
    if (!recording.ok) {
      throw new ForbiddenException({
        code: `LIBRARY.LOSS.${recording.reason}`,
        message: 'A loss is recorded only by a person.',
      });
    }
    const organizationId = found.organization_id;
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    return runLibraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.loss.record',
        input: {
          copy_id: dto.copy_id,
          loan_id: dto.loan_id,
          kind: dto.kind,
          notes: dto.notes,
        },
      },
      async (tx) => {
        const copy = await tx.library_copies.findFirst({
          where: {
            id: dto.copy_id,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
          },
        });
        if (!copy) {
          throw libraryNotFound(
            'library.loss.record',
            actor,
            'Copy not found',
            'SCOPE_MISS',
            organizationId,
          );
        }
        const loan = dto.loan_id
          ? await tx.library_loans.findFirst({
              where: {
                id: dto.loan_id,
                copy_id: copy.id,
                tenant_id: actor.tenantId,
                organization_id: organizationId,
              },
            })
          : null;
        if (dto.loan_id && !loan) {
          throw libraryNotFound(
            'library.loss.record',
            actor,
            'Loan not found',
            'SCOPE_MISS',
            organizationId,
          );
        }
        const loss = await tx.library_losses.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            copy_id: copy.id,
            loan_id: loan?.id ?? null,
          },
        });
        // The custody evidence at the moment of the report survives every later correction.
        await tx.library_loss_versions.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            loss_id: loss.id,
            version: 1,
            kind: dto.kind,
            notes: dto.notes,
            recorded_by: actor.userId,
            custody_evidence: {
              copy_state: copy.custody_state,
              copy_version: copy.version,
              loan_id: loan?.id ?? null,
              loan_open: loan ? loan.returned_at === null : false,
            },
            intent_id: dto.intent_id,
          },
        });
        if (dto.kind === 'LOST') {
          const moved = await casCopyTransition(tx, ctx, {
            copy,
            event: 'LOSS',
            from: ['AVAILABLE', 'ON_LOAN'],
            to: 'LOST',
            reference: { kind: 'LOSS', id: loss.id },
          });
          if (!moved) {
            // Reserved, already lost/retired, or moved by a concurrent claim: refuse.
            // The whole transaction rolls back, so no loss or version is recorded.
            throw libraryConflict(
              'LIBRARY.LOSS.COPY_NOT_LOSSABLE',
              'This copy cannot be marked lost right now. Release its reservation or reload it.',
            );
          }
        }
        await appendLibraryAudit(
          tx,
          ctx,
          'library.loss.recorded',
          'library_loss',
          loss.id,
          { kind: dto.kind },
        );
        return libraryOk(
          await readLoss(tx, actor.tenantId, organizationId, loss.id),
          loss.id,
        );
      },
      (client, id) => readLoss(client, actor.tenantId, organizationId, id),
    );
  });
}

/**
 * Custody follows the corrected loss fact (FR-018, planLossCustody): a loss
 * corrected away from LOST returns an unloaned copy to circulation, and one
 * corrected to LOST marks the copy lost, through the same compare-and-set every
 * transition uses. A confirmation moves nothing. Runs inside the review's
 * transaction, so a refusal leaves no new loss version behind.
 */
function applyLossCustody(
  tx: LibraryTx,
  ctx: LibraryCtx,
  args: {
    lossId: string;
    priorKind: LibraryLossKind;
    newKind: LibraryLossKind;
  },
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const scoped = {
      tenant_id: ctx.actor.tenantId,
      organization_id: ctx.organizationId,
    };
    const loss = await tx.library_losses.findFirst({
      where: { id: args.lossId, ...scoped },
      select: { copy_id: true },
    });
    const copy = loss
      ? await tx.library_copies.findFirst({
          where: { id: loss.copy_id, ...scoped },
        })
      : null;
    if (!copy) return;
    const openLoan = await tx.library_loans.findFirst({
      where: { copy_id: copy.id, ...scoped, returned_at: null },
      select: { id: true },
    });
    const custody = planLossCustody({
      priorKind: args.priorKind,
      newKind: args.newKind,
      copyState: copy.custody_state as LibraryCustodyState,
      hasOpenLoan: openLoan !== null,
    });
    if (custody.action === 'NONE') return;
    const moved =
      custody.action !== 'REFUSE' &&
      (await casCopyTransition(tx, ctx, {
        copy,
        event: custody.event,
        from: custody.action === 'RESTORE' ? [custody.from] : custody.from,
        to: custody.action === 'RESTORE' ? custody.to : 'LOST',
        reference: { kind: 'LOSS', id: args.lossId },
      }));
    if (!moved) {
      throw libraryConflict(
        'LIBRARY.LOSS.COPY_NOT_LOSSABLE',
        'This copy cannot be marked lost right now. Release its reservation or reload it.',
      );
    }
  });
}

export function reviewLibraryLoss(
  prisma: PrismaService,
  actor: LibraryActor,
  lossId: string,
  dto: ReviewLibraryLossDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.loss.review',
    );
    const found = await prisma.library_losses.findFirst({
      where: {
        id: lossId,
        tenant_id: actor.tenantId,
        ...libraryRecordScopeWhere<Prisma.library_lossesWhereInput>(scope),
      },
      select: { organization_id: true },
    });
    if (!found) {
      throw libraryNotFound(
        'library.loss.review',
        actor,
        'Loss record not found',
      );
    }
    const organizationId = found.organization_id;
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    return runLibraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.loss.review',
        input: {
          lossId,
          expected_version: dto.expected_version,
          decision: dto.decision,
          corrected_kind: dto.corrected_kind,
          notes: dto.notes,
        },
      },
      async (tx) => {
        const prior = await tx.library_loss_versions.findFirst({
          where: {
            loss_id: lossId,
            version: dto.expected_version,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
          },
        });
        if (!prior) {
          return libraryLost(
            'LIBRARY.LOSS.VERSION_STALE',
            'This loss record changed since you opened it. Reload it and review again.',
          );
        }
        const plan = planLossReview({
          prior: {
            version: prior.version,
            kind: prior.kind as LibraryLossKind,
            recordedBy: prior.recorded_by,
            custodyEvidence: prior.custody_evidence as Record<string, unknown>,
          },
          reviewer: actor.userId,
          decision: dto.decision,
          correctedKind: dto.corrected_kind,
        });
        if (!plan.ok) {
          if (plan.reason === 'REVIEWER_CONFLICT') {
            logLibraryDenial(
              'library.loss.review',
              'SEPARATION_OF_DUTIES',
              actor.tenantId,
              organizationId,
            );
            throw new ForbiddenException({
              code: 'LIBRARY.LOSS.REVIEWER_CONFLICT',
              message: 'The person who recorded a loss cannot review it.',
            });
          }
          throw libraryUnprocessable(
            'LIBRARY.LOSS.CORRECTION_REQUIRED',
            'A correction needs the corrected kind.',
          );
        }
        const moved = await tx.library_losses.updateMany({
          where: {
            id: lossId,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            latest_version: dto.expected_version,
          },
          data: {
            latest_version: { increment: 1 },
            state: dto.decision === 'CORRECT' ? 'CORRECTED' : 'REVIEWED',
            updated_at: new Date(),
          },
        });
        if (moved.count === 0) {
          return libraryLost(
            'LIBRARY.LOSS.VERSION_STALE',
            'This loss record changed since you opened it. Reload it and review again.',
          );
        }
        await tx.library_loss_versions.create({
          data: {
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            loss_id: lossId,
            version: plan.nextVersion,
            kind: plan.kind,
            notes: dto.notes,
            recorded_by: prior.recorded_by,
            reviewed_by: actor.userId,
            review_decision: dto.decision,
            supersedes_version: plan.supersedesVersion,
            custody_evidence: {
              prior: plan.priorEvidenceRetained as Prisma.InputJsonObject,
            },
            intent_id: dto.intent_id,
          },
        });
        await applyLossCustody(tx, ctx, {
          lossId,
          priorKind: prior.kind as LibraryLossKind,
          newKind: plan.kind,
        });
        await appendLibraryAudit(
          tx,
          ctx,
          dto.decision === 'CORRECT'
            ? 'library.loss.corrected'
            : 'library.loss.reviewed',
          'library_loss',
          lossId,
          { version: plan.nextVersion },
        );
        return libraryOk(
          await readLoss(tx, actor.tenantId, organizationId, lossId),
          lossId,
        );
      },
      (client, id) => readLoss(client, actor.tenantId, organizationId, id),
    );
  });
}
