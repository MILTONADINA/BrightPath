/**
 * features/feature-63 FR-023.b: the class indicator read stores values, so the
 * writing transaction takes one lock for the definition and window and then
 * reads the live school grant and this session's second factor again. A grant
 * or a proof that ended while the request waited writes nothing.
 */
import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { loadSessionAssurance } from '../auth/mfa-session-proof.helper';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  IndicatorScope,
  ParticipationIndicatorStore,
} from './participation-indicators.service';

export type IndicatorValueRow = Parameters<
  ParticipationIndicatorStore['saveIndicatorValue']
>[1];

export interface IndicatorWriter {
  actorId: string;
  sessionId: string | null;
}

export abstract class IndicatorWriteGate {
  /** Saves the rows of one definition and window; returns their ids in order. */
  abstract save(
    scope: IndicatorScope,
    writer: IndicatorWriter,
    rows: readonly IndicatorValueRow[],
    store: ParticipationIndicatorStore,
  ): Promise<string[]>;
}

/** Saves in order, on the given transaction when there is one. */
export async function saveInOrder(
  store: ParticipationIndicatorStore,
  scope: IndicatorScope,
  rows: readonly IndicatorValueRow[],
  tx?: Prisma.TransactionClient,
): Promise<string[]> {
  const ids: string[] = [];
  for (const row of rows) {
    ids.push(await store.saveIndicatorValue(scope, row, tx));
  }
  return ids;
}

@Injectable()
export class StoredIndicatorWriteGate extends IndicatorWriteGate {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  save(
    scope: IndicatorScope,
    writer: IndicatorWriter,
    rows: readonly IndicatorValueRow[],
    store: ParticipationIndicatorStore,
  ): Promise<string[]> {
    if (rows.length === 0) return Promise.resolve([]);
    const { definitionId, windowStart, windowEnd } = rows[0];
    const key = `indicator-values:${scope.tenantId}:${definitionId}:${windowStart.toISOString()}:${windowEnd.toISOString()}`;
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
      const { elevation } = await loadSessionAssurance(
        tx,
        writer.actorId,
        writer.sessionId,
      );
      const held = await holdsCapability(
        scope.tenantId,
        scope.organizationId,
        'analytics.participation.indicators.read',
        writer.actorId,
        new Date(),
        tx,
        elevation !== null,
      );
      if (!held) {
        new Logger('ParticipationIndicators').warn('Capability ended in wait');
        throw new ForbiddenException({ code: 'CAPABILITY.NOT_GRANTED' });
      }
      return saveInOrder(store, scope, rows, tx);
    });
  }
}
