import type { Prisma } from '@prisma/client';
import type { QueryResultRow } from 'pg';
import type { SignupSql } from '../signup-safeguards/signup-safeguards.ports';

/** The safeguard statements on one Prisma connection, parameterized as written. */
export function signupSafeguardSql(
  connection: Pick<Prisma.TransactionClient, '$queryRaw'>,
): SignupSql {
  return {
    async query<R extends QueryResultRow>(statement: Prisma.Sql) {
      return { rows: await connection.$queryRaw<R[]>(statement) };
    },
  };
}
