import { randomUUID } from 'crypto';
import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { SecurityOpsFakeDb } from './security-ops-fake-db.spec-helper';

/**
 * Nullable columns (schema.prisma) that a create omits and Postgres stores as
 * NULL, so Prisma reads them back as `null`. The shared fake would leave them
 * `undefined`, which JSON drops, making a response look narrower than the wire.
 */
const NULL_ON_CREATE: Record<string, string[]> = {
  facility_work_orders: [
    'assignee_id',
    'approver_id',
    'completed_by',
    'completed_at',
    'completion_evidence',
  ],
  security_visitor_entries: ['exited_at', 'expired_at'],
};

/**
 * Tables whose `id` is `gen_random_uuid()` and which the service creates
 * without an id: the shared fake would mint `gen-N`, which is not the uuid
 * production returns.
 */
const UUID_ID_ON_CREATE = new Set(['security_incident_actors']);

function nullFillingDb(db: SecurityOpsFakeDb): object {
  return new Proxy(db, {
    get(target, table, receiver) {
      const member: unknown = Reflect.get(target, table, receiver);
      const name = typeof table === 'string' ? table : '';
      const nullable = NULL_ON_CREATE[name] ?? [];
      const uuidId = UUID_ID_ON_CREATE.has(name);
      if (
        (nullable.length === 0 && !uuidId) ||
        member === null ||
        typeof member !== 'object'
      ) {
        return member;
      }
      const delegate = member as {
        create: (args: { data: object }) => Promise<unknown>;
      };
      return {
        ...delegate,
        create: (args: { data: object }) =>
          delegate.create({
            ...args,
            data: {
              ...(uuidId ? { id: randomUUID() } : {}),
              ...Object.fromEntries(nullable.map((c) => [c, null])),
              ...args.data,
            },
          }),
      };
    },
  });
}

/**
 * The feature-33 in-memory Prisma whose results honour `select` and NULL
 * defaults like the real client, for the response-shape specs
 * (INV-CONTRACT-023): a service must be judged on what production returns.
 */
export function shapeDb(): { db: SecurityOpsFakeDb; prisma: never } {
  const db = new SecurityOpsFakeDb();
  return { db, prisma: selectHonouringPrisma(nullFillingDb(db)) as never };
}

export const shapeUuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
