import { Prisma } from '@prisma/client';
import { later } from './admissions-later';

type Row = Record<string, unknown>;

/**
 * In-memory stand-in for `admission_outbox` (FR-021). It keeps the migration's
 * unique rule, one fact per (tenant, aggregate type, aggregate, event), and refuses
 * a duplicate with a Prisma P2002 as the database would. `rows` may be lazy so a
 * spec's transaction rollback can swap the table array.
 */
export function outboxDelegate(rows?: () => Row[]) {
  const store: Row[] = [];
  const table = rows ?? (() => store);
  return {
    all: () => table(),
    create: (args: { data: Row }) =>
      later(() => {
        const data = args.data;
        const clash = table().some(
          (row) =>
            row.tenant_id === data.tenant_id &&
            row.aggregate_type === data.aggregate_type &&
            row.aggregate_id === data.aggregate_id &&
            row.event_type === data.event_type,
        );
        if (clash) {
          throw new Prisma.PrismaClientKnownRequestError('unique constraint', {
            code: 'P2002',
            clientVersion: 'test',
          });
        }
        const row: Row = {
          id: `outbox-${table().length + 1}`,
          delivery_state: 'PENDING',
          attempts: 0,
          delivered_at: null,
          ...data,
        };
        table().push(row);
        return row;
      }),
    findMany: (args: { where?: Row }) =>
      later(() =>
        table().filter((row) =>
          Object.entries(args.where ?? {}).every(
            ([key, value]) => row[key] === value,
          ),
        ),
      ),
  };
}
