/** Fine ledger helpers split from library-fine-transitions.helper.ts. */
import {
  HttpException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LIBRARY_SYSTEM_ACTOR_ID, type LibraryCtx } from './library.helper';

// ---------------------------------------------------------------------------
// The finance ledger is a port: the money ledger (features 18 and 19) owns
// obligations, balances, payments and corrections; the library only asks it to
// create one obligation, hold collection while a dispute is open, and append a
// reversal. Every call carries an idempotency key so a retry is the same effect.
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

function journalLedgerEffect(
  prisma: PrismaService,
  ctx: LibraryCtx,
  effect: LibraryLedgerEffect,
  status: 'pending' | 'refused',
): Promise<unknown> {
  return prisma.audit_logs.create({
    data: {
      tenant_id: ctx.actor.tenantId,
      user_id:
        ctx.actor.userId === LIBRARY_SYSTEM_ACTOR_ID ? null : ctx.actor.userId,
      action: `library.ledger.${status}`,
      resource_type: 'library_ledger_effect',
      changes: {
        organization_id: ctx.organizationId,
        intent_id: ctx.intentId,
        effect,
      },
      status,
    },
  });
}

export async function callLedger<T>(
  prisma: PrismaService,
  ctx: LibraryCtx,
  effect: LibraryLedgerEffect,
  call: () => Promise<T>,
): Promise<T> {
  try {
    await journalLedgerEffect(prisma, ctx, effect, 'pending');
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
      await journalLedgerEffect(prisma, ctx, effect, 'refused').catch(
        () => undefined,
      );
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
