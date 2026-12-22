import { Prisma } from '@prisma/client';
import type { QueryResultRow } from 'pg';
import type { SignupSql } from '../signup-safeguards/signup-safeguards.ports';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A raw Prisma parameter may arrive typed as text, so uuid and jsonb targets
 * are cast explicitly. In the safeguard statements every uuid-shaped value
 * targets a uuid column and every serialized object targets a jsonb column. */
function cast(value: unknown): string {
  if (typeof value !== 'string') return '';
  if (UUID.test(value)) return '::uuid';
  return value.startsWith('{') ? '::jsonb' : '';
}

/** The `$n` statements of signup-safeguards as one parameterized Prisma query. */
export function signupSafeguardSql(
  connection: Pick<Prisma.TransactionClient, '$queryRaw'>,
): SignupSql {
  return {
    async query<R extends QueryResultRow>(
      text: string,
      values: unknown[] = [],
    ) {
      const strings: string[] = [];
      const bound: unknown[] = [];
      let pending = '';
      text.split(/\$(\d+)/).forEach((part, index) => {
        if (index % 2 === 0) {
          pending += part;
          return;
        }
        const value = values[Number(part) - 1];
        strings.push(pending);
        bound.push(value);
        pending = cast(value);
      });
      strings.push(pending);
      const rows = await connection.$queryRaw<R[]>(
        Prisma.sql(strings, ...bound),
      );
      return { rows };
    },
  };
}
