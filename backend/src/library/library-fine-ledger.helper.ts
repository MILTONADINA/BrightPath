/** Fine ledger helpers split from library-fine-transitions.helper.ts. */
import {
  HttpException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { idempotencyFingerprint } from '../common/idempotency-fingerprint.helper';
import {
  LIBRARY_SYSTEM_ACTOR_ID,
  libraryConflict,
  type LibraryCtx,
} from './library.helper';

// ---------------------------------------------------------------------------
// The finance ledger is a port: the money ledger (features 18 and 19) owns
// obligations, balances, payments and corrections; the library only asks it to
// create one obligation, hold collection while a dispute is open, and append a
// reversal. Every call carries an idempotency key so a retry is the same effect.
// Intent ids are unique per (tenant, school), not per tenant, so the key is
// school-scoped by contract: postObligation keys on (tenantId, organizationId,
// idempotencyKey); hold/release/reverse key on (tenantId, ledgerRef,
// idempotencyKey), and a ledgerRef names exactly one school's obligation.
// ---------------------------------------------------------------------------
export interface LibraryFineLedgerPort {
  postObligation(input: {
    tenantId: string;
    organizationId: string;
    idempotencyKey: string;
    currency: string;
    amountMinor: number; // justified: exact integer minor currency units (FR-009), never a float
    sourceRef: string;
    policyVersion: string;
    borrowerRef: string;
  }): Promise<{ ledgerRef: string }>;
  holdCollection(input: {
    tenantId: string;
    ledgerRef: string;
    idempotencyKey: string;
  }): Promise<void>;
  releaseHold(input: {
    tenantId: string;
    ledgerRef: string;
    idempotencyKey: string;
  }): Promise<void>;
  reverseObligation(input: {
    tenantId: string;
    ledgerRef: string;
    idempotencyKey: string;
  }): Promise<{ correctionRef: string }>;
}

export const LIBRARY_FINE_LEDGER = Symbol('LIBRARY_FINE_LEDGER');

/** Fail closed until the finance ledger is bound: no obligation without a ledger entry. */
@Injectable()
export class UnavailableLibraryFineLedger implements LibraryFineLedgerPort {
  private unavailable<T>(): Promise<T> {
    return Promise.reject(
      new ServiceUnavailableException({
        code: 'LIBRARY.FINE.LEDGER_UNAVAILABLE',
        message:
          'The finance ledger is not available, so no library obligation can be created.',
      }),
    );
  }
  postObligation(): Promise<{ ledgerRef: string }> {
    return this.unavailable();
  }
  holdCollection(): Promise<void> {
    return this.unavailable();
  }
  releaseHold(): Promise<void> {
    return this.unavailable();
  }
  reverseObligation(): Promise<{ correctionRef: string }> {
    return this.unavailable();
  }
}

// ---------------------------------------------------------------------------
// Every ledger call is made INSIDE the transaction that holds the source lock (so
// the headroom check cannot be raced), which is also why it needs three things
// the transaction alone cannot give it (FR-003: an unknown outcome stays visibly
// indeterminate and is never converted into success):
//  1. a durable fact written BEFORE the call, outside the transaction, so a call
//     whose result is lost - the ledger answered and the commit then failed, the
//     call timed out, the process died - stays visible as a pending effect keyed
//     by the intent. A definite refusal (an HTTP error the ledger itself answered)
//     closes it with a `refused` fact; anything else stays pending for
//     reconciliation. No evidence, no call: the request fails closed.
//  2. a bound on the call that is shorter than the transaction timeout (Prisma's
//     interactive default is 5 s), so a slow ledger fails the request cleanly
//     rather than dying with the transaction mid-call.
//  3. the intent id as the ledger's idempotency key, so the caller's retry
//     replays the same effect and converges instead of posting a second one.
//  4. the effect's BINDING plus the actor and complete semantic request in that same
//     fact. A lost acknowledgement rolls the transaction - and the intent digest
//     with it - back, while the ledger may already hold the effect. The fact is
//     therefore what stops the same intent being re-used for different content
//     (it would converge on the ledger's FIRST payload while the local row
//     recorded the second), and what keeps the unresolved amount reserved
//     against the source's headroom until the effect resolves.
// ---------------------------------------------------------------------------
const logger = new Logger('LibraryLedger');

/** Mutable only so a test can shorten the bound; production never changes it. */
export const LIBRARY_LEDGER_LIMITS = { callTimeoutMs: 3_000 };

export type LibraryLedgerEffect =
  'POST_OBLIGATION' | 'HOLD_COLLECTION' | 'RELEASE_HOLD' | 'REVERSE_OBLIGATION';

/** The ledger did not answer inside the bound: the outcome is UNKNOWN, not refused. */
export class LibraryLedgerTimeoutException extends ServiceUnavailableException {
  constructor() {
    super({
      code: 'LIBRARY.FINE.LEDGER_TIMEOUT',
      message:
        'The finance ledger did not answer in time, so the result is not known yet. Try again with the same request.',
    });
  }
}

/** What the call asks of the ledger: scalars only, so it is journaled verbatim. */
export type LibraryLedgerBinding = Record<string, string | number>;

/** Reuse the full intent context so non-ledger fields survive rollback too. */
type LibraryLedgerContext = LibraryCtx & { operation: string; input: unknown };

const EFFECT_RESOURCE = 'library_ledger_effect';
/** Journal rows per page; every matching row is read, page by page, never a prefix. */
const JOURNAL_PAGE_SIZE = 1000;

function journalLedgerEffect(
  prisma: PrismaService,
  ctx: LibraryCtx,
  effect: LibraryLedgerEffect,
  status: 'pending' | 'refused',
  binding: LibraryLedgerBinding,
  bindingDigest: string,
): Promise<unknown> {
  return prisma.audit_logs.create({
    data: {
      tenant_id: ctx.actor.tenantId,
      user_id:
        ctx.actor.userId === LIBRARY_SYSTEM_ACTOR_ID ? null : ctx.actor.userId,
      action: `library.ledger.${status}`,
      resource_type: EFFECT_RESOURCE,
      resource_id: ctx.intentId,
      changes: {
        organization_id: ctx.organizationId,
        intent_id: ctx.intentId,
        effect,
        binding_digest: bindingDigest,
        ...binding,
      },
      status,
    },
  });
}

interface EffectFact {
  id?: string;
  action: string;
  changes: unknown;
}

/**
 * Every journal fact matching `where`, read page by page on a stable id cursor.
 * A silent prefix would drop pending effects past it from the reserved
 * headroom, so the read never stops short of the last matching row.
 */
async function readJournal(
  prisma: PrismaService | Prisma.TransactionClient,
  where: Prisma.audit_logsWhereInput,
): Promise<EffectFact[]> {
  const facts: EffectFact[] = [];
  let cursor: string | undefined;
  for (;;) {
    const page: Required<EffectFact>[] = await prisma.audit_logs.findMany({
      where,
      select: { id: true, action: true, changes: true },
      orderBy: { id: 'asc' },
      take: JOURNAL_PAGE_SIZE,
      ...(cursor === undefined ? {} : { cursor: { id: cursor }, skip: 1 }),
    });
    facts.push(...page);
    if (page.length < JOURNAL_PAGE_SIZE) return facts;
    cursor = page[page.length - 1].id;
  }
}

interface OpenAttempt {
  intentId: string;
  sent: number;
  changes: Record<string, unknown>;
}

/**
 * Per (intent, binding digest): attempts sent minus attempts the ledger
 * refused. Intents never merge: two intents with equal payloads are two
 * separate effects, each resolved on its own.
 */
function openAttempts(facts: EffectFact[], effect?: string) {
  const open = new Map<string, OpenAttempt>();
  for (const fact of facts) {
    const c = fact.changes as Record<string, unknown> | null;
    if (!c || (effect !== undefined && c.effect !== effect)) continue;
    const key = `${String(c.intent_id)}:${String(c.binding_digest)}`;
    const entry = open.get(key) ?? {
      intentId: String(c.intent_id),
      sent: 0,
      changes: c,
    };
    entry.sent += fact.action === 'library.ledger.pending' ? 1 : -1;
    open.set(key, entry);
  }
  return [...open.values()].filter((entry) => entry.sent > 0);
}

/**
 * An earlier attempt of THIS intent asked the ledger for something else (a
 * different payload, or a different effect such as a reversal) and never
 * learned the outcome: the ledger may hold it, so a contradictory retry is
 * refused until that attempt is reconciled.
 */
async function assertNoDivergentEffect(
  prisma: PrismaService,
  ctx: LibraryCtx,
  bindingDigest: string,
): Promise<void> {
  const facts = await readJournal(prisma, {
    tenant_id: ctx.actor.tenantId,
    resource_type: EFFECT_RESOURCE,
    resource_id: ctx.intentId,
    // Intent ids repeat across schools of a tenant: read only this school's journal.
    changes: { path: ['organization_id'], equals: ctx.organizationId },
  });
  const divergent = openAttempts(facts).filter(
    (entry) => entry.changes.binding_digest !== bindingDigest,
  );
  if (divergent.length > 0) {
    throw libraryConflict(
      'LIBRARY.INTENT.REUSED',
      'This intent already has an unresolved finance-ledger effect for different content.',
    );
  }
}

/**
 * Minor units that other intents have sent to the ledger on a source and not
 * resolved: they may already be posted, so they count against the headroom.
 * `exceptIntentId` is the caller's own intent (its retry converges on the same
 * effect, it must not be blocked by itself). An intent whose obligation is
 * stored is already counted by the obligation rows.
 */
export async function unresolvedLedgerMinor(
  prisma: PrismaService | Prisma.TransactionClient,
  scope: {
    tenantId: string;
    organizationId: string;
    sourceKind: string;
    sourceId: string;
    exceptIntentId: string;
  },
): Promise<number> {
  const facts = await readJournal(prisma, {
    tenant_id: scope.tenantId,
    resource_type: EFFECT_RESOURCE,
    AND: [
      { changes: { path: ['effect'], equals: 'POST_OBLIGATION' } },
      { changes: { path: ['source_id'], equals: scope.sourceId } },
      { changes: { path: ['source_kind'], equals: scope.sourceKind } },
      { changes: { path: ['organization_id'], equals: scope.organizationId } },
    ],
  });
  // One unresolved amount per intent: its retries repeat the same effect.
  const byIntent = new Map<string, number>();
  for (const entry of openAttempts(facts)) {
    if (entry.intentId === scope.exceptIntentId) continue;
    byIntent.set(
      entry.intentId,
      Math.max(
        byIntent.get(entry.intentId) ?? 0,
        Number(entry.changes.amount_minor),
      ),
    );
  }
  if (byIntent.size === 0) return 0;
  const stored = await prisma.library_fine_obligations.findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      intent_id: { in: [...byIntent.keys()] },
    },
    select: { intent_id: true },
    take: byIntent.size,
  });
  for (const row of stored) byIntent.delete(row.intent_id);
  return [...byIntent.values()].reduce((sum, amount) => sum + amount, 0);
}

export async function callLedger<T>(
  prisma: PrismaService,
  ctx: LibraryLedgerContext,
  effect: LibraryLedgerEffect,
  binding: LibraryLedgerBinding,
  call: () => Promise<T>,
): Promise<T> {
  // The intent row rolls back on uncertainty. Its unique school-scoped key
  // serializes attempts until commit/rollback; this independent journal keeps
  // the complete request bound after rollback, before any next ledger call.
  // Older unresolved v1 facts cannot prove this binding and fail closed.
  const bindingDigest = idempotencyFingerprint('brightpath-library-ledger-v2', {
    effect,
    binding,
    actorId: ctx.actor.userId,
    operation: ctx.operation,
    input: ctx.input,
  });
  await assertNoDivergentEffect(prisma, ctx, bindingDigest);
  try {
    await journalLedgerEffect(
      prisma,
      ctx,
      effect,
      'pending',
      binding,
      bindingDigest,
    );
  } catch {
    throw new ServiceUnavailableException({
      code: 'LIBRARY.FINE.LEDGER_UNAVAILABLE',
      message:
        'The finance ledger call could not be recorded, so nothing was sent. Try again.',
    });
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      call(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new LibraryLedgerTimeoutException()),
          LIBRARY_LEDGER_LIMITS.callTimeoutMs,
        );
      }),
    ]);
  } catch (error) {
    if (
      error instanceof HttpException &&
      !(error instanceof LibraryLedgerTimeoutException)
    ) {
      // The ledger answered with a refusal: the call certainly had no effect.
      await journalLedgerEffect(
        prisma,
        ctx,
        effect,
        'refused',
        binding,
        bindingDigest,
      ).catch(() => undefined);
    } else {
      logger.error(
        JSON.stringify({
          event: 'library.ledger.indeterminate',
          effect,
          tenant: ctx.actor.tenantId,
          school: ctx.organizationId,
        }),
      );
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
