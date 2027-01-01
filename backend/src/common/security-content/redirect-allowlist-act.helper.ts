/**
 * Feature 33 FR-032: every draft, publication and ending runs the same way. One
 * lock, then the live operator grant, the roster duty and this session's second
 * factor are read again in the writing transaction, then the act's own intent
 * decides whether this is a repeat. Everything refused before the first write
 * releases the Idempotency-Key.
 */
import type { Prisma } from '@prisma/client';
import { loadSessionElevation } from '../../auth/mfa-session-proof.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { beforeWrite } from '../errors/before-write.helper';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  requirePlatformOperator,
  versionRefusal,
  type PlatformOperatorPort,
} from './governed-record.helper';

const FAMILY = 'platform.redirect_allowlist';

/** The signed-in person and the provider session their proof belongs to. */
export interface Acting {
  personId: string | undefined;
  sessionId: string | null;
}

/** Which roster duty the act asks for; an ending takes either. */
export type ActDuty = 'draft' | 'approve' | 'either';

function requireDuty(
  operators: PlatformOperatorPort,
  duty: ActDuty,
  personId: string | undefined,
  tx?: Prisma.TransactionClient,
): Promise<string> {
  const ask = (step: 'draft' | 'approve') =>
    requirePlatformOperator(operators, step, FAMILY, personId, tx);
  if (duty !== 'either') return ask(duty);
  return ask('draft').catch(() => ask('approve'));
}

async function requireStillOperator(
  operators: PlatformOperatorPort,
  duty: ActDuty,
  acting: Acting,
  tx: Prisma.TransactionClient,
): Promise<string> {
  const person = await requireDuty(operators, duty, acting.personId, tx);
  if (!(await loadSessionElevation(tx, person, acting.sessionId))) {
    throw new DomainException(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'Confirm your second factor, then try again',
    );
  }
  return person;
}

export interface RedirectAct<T> {
  duty: ActDuty;
  /** Digest of the act, its actor and its content. */
  digest: string;
  /** The row this intent already stored, if any. */
  find: (tx: Prisma.TransactionClient) => Promise<T | null>;
  /** Checks, wrapped in `refusable`, then the writes. */
  run: (
    tx: Prisma.TransactionClient,
    personId: string,
    refusable: typeof beforeWrite,
  ) => Promise<T>;
}

export function actOnRedirect<T extends { request_digest: string }>(
  prisma: PrismaService,
  operators: PlatformOperatorPort,
  acting: Acting,
  act: RedirectAct<T>,
): Promise<T> {
  // Asked first outside the transaction, which records the roster order.
  return beforeWrite(() =>
    requireDuty(operators, act.duty, acting.personId),
  ).then(() => inTransaction(prisma, operators, acting, act));
}

function inTransaction<T extends { request_digest: string }>(
  prisma: PrismaService,
  operators: PlatformOperatorPort,
  acting: Acting,
  act: RedirectAct<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    const { person, prior } = await beforeWrite(async () => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(
        hashtextextended('platform.redirect_allowlist', 0))`;
      const person = await requireStillOperator(
        operators,
        act.duty,
        acting,
        tx,
      );
      const prior = await act.find(tx);
      if (prior && prior.request_digest !== act.digest) {
        throw new DomainException(
          ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
          'This intent id was already used for a different request',
        );
      }
      return { person, prior };
    });
    return prior ?? act.run(tx, person, beforeWrite);
  });
}

export const staleVersion = () =>
  versionRefusal(
    'STALE',
    'A newer version, draft or ending exists; read the list and draft again',
  );
