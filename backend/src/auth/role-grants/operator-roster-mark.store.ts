/**
 * Feature 30 FR-056: the durable roster mark, shared by every instance. The
 * highest row of the append-only table is the mark. `raise` reads and records
 * under one advisory lock in one transaction; `read` writes nothing. A missing
 * or malformed row answers null (unknown), and a database error rejects, so
 * the caller refuses either way.
 */
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { RoleGrantClient } from './role-grant.resolver';
import type {
  OperatorRosterMarkStore,
  RosterMark,
} from './authority-source.ports';

const LOCK = 'platform_operator_roster_marks';
const HIGHEST = {
  orderBy: { sequence: 'desc' },
  select: { sequence: true, digest: true },
} as const;

function asMark(row: { sequence: bigint; digest: string }): RosterMark | null {
  const sequence = Number(row.sequence);
  if (!Number.isSafeInteger(sequence) || sequence < 1) return null;
  if (!/^[0-9a-f]{64}$/.test(row.digest)) return null;
  return { sequence, digest: row.digest };
}

@Injectable()
export class PrismaOperatorRosterMark implements OperatorRosterMarkStore {
  constructor(private readonly prisma: PrismaService) {}

  async read(
    tx?: RoleGrantClient &
      Partial<Pick<Prisma.TransactionClient, 'platform_operator_roster_marks'>>,
  ): Promise<RosterMark | null> {
    const marks =
      tx?.platform_operator_roster_marks ??
      this.prisma.platform_operator_roster_marks;
    const row = await marks.findFirst(HIGHEST);
    return row ? asMark(row) : null;
  }

  raise(verified: RosterMark): Promise<RosterMark | null> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw(
        Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${LOCK}, 0))`,
      );
      const row = await tx.platform_operator_roster_marks.findFirst(HIGHEST);
      const mark = row ? asMark(row) : null;
      if (row && (!mark || verified.sequence <= mark.sequence)) return mark;
      await tx.platform_operator_roster_marks.create({
        data: {
          sequence: BigInt(verified.sequence),
          digest: verified.digest,
        },
      });
      return verified;
    });
  }
}
