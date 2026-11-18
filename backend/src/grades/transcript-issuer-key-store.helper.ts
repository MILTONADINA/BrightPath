import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { readCompleteSet } from '../common/complete-read.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  deriveKeyState,
  type IssuerKeyEventRow,
} from './transcript-issuer-key-state.helper';

/**
 * FR-013: the key-table queries shared by the key service. Every query is predicated on
 * tenant_id and issuer_id; a service_role client bypasses RLS, so the predicate is the
 * only tenant boundary here.
 */

export type KeyClient = Prisma.TransactionClient | PrismaService;

/**
 * The key state is derived from the WHOLE event history, so a partial read would
 * derive a wrong state (e.g. miss a revocation). The set is walked to exhaustion.
 */
export function loadKeyEvents(
  client: KeyClient,
  tenantId: string,
  issuerId: string,
): Promise<IssuerKeyEventRow[]> {
  return readCompleteSet(
    'issuer key events',
    (take, cursorId) =>
      client.transcript_issuer_key_events.findMany({
        where: { tenant_id: tenantId, issuer_id: issuerId },
        select: {
          id: true,
          key_version: true,
          event_kind: true,
          superseded_by_version: true,
        },
        orderBy: { id: 'asc' },
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    { pageSize: 500, ceiling: 20000 },
  );
}

export async function findKeyVersion(
  client: KeyClient,
  tenantId: string,
  issuerId: string,
  keyVersion: number,
) {
  const key = await client.transcript_issuer_keys.findFirst({
    where: {
      tenant_id: tenantId,
      issuer_id: issuerId,
      key_version: keyVersion,
    },
  });
  if (!key) throw new NotFoundException('Issuer key version not found');
  return key;
}

/**
 * Supersede a prior version unless it is already revoked (revocation dominates). The
 * event is system-generated and carries a fresh intent id; the registering intent
 * deduplicates the whole transaction, so a replay never reaches this row.
 */
export async function appendSupersededEvent(
  tx: Prisma.TransactionClient,
  tenantId: string,
  userId: string,
  input: { issuerId: string; keyVersion: number; supersededBy: number },
): Promise<void> {
  const events = await loadKeyEvents(tx, tenantId, input.issuerId);
  if (deriveKeyState(events, input.keyVersion) === 'revoked') return;
  await tx.transcript_issuer_key_events.create({
    data: {
      tenant_id: tenantId,
      issuer_id: input.issuerId,
      key_version: input.keyVersion,
      event_kind: 'superseded',
      superseded_by_version: input.supersededBy,
      reason: `superseded by key version ${input.supersededBy}`,
      intent_id: randomUUID(),
      actor_id: userId,
    },
  });
}

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/** A replayed revoke intent must name the same key version; otherwise it is a conflict. */
export function assertSameRevocation<
  T extends { issuer_id: string; key_version: number; event_kind: string },
>(replay: T, issuerId: string, keyVersion: number): T {
  if (
    replay.issuer_id !== issuerId ||
    replay.key_version !== keyVersion ||
    replay.event_kind !== 'revoked'
  ) {
    throw new ConflictException(
      'This intent_id was already used for a different key event',
    );
  }
  return replay;
}
