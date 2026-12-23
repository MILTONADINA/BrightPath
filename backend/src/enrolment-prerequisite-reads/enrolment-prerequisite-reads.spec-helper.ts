import { matches, type Row } from '../common/testing/in-memory-where';
import { openPeriodSeed } from '../enrolment-create/enrolment-period.spec-helper';
import {
  enrolmentShapeTx,
  SHAPE_NOW,
} from '../enrolment-create/enrolment-shape.spec-helper';

/**
 * In-memory fixtures for the enrolment-prerequisite reads. The tables are the
 * ones the create operation's own specs use; the only addition is a `findMany`
 * on the prerequisite records that evaluates the exact WHERE the list sends, so
 * a dropped predicate lets a row through. Storage double only: the real-database
 * proof is the repo-contract test beside it.
 */
export const id = (n: number) =>
  `00000000-0000-4000-9000-${String(n).padStart(12, '0')}`;

export const TENANT = id(1);
export const OTHER_TENANT = id(2);
export const SCHOOL = id(3);
export const OTHER_SCHOOL = id(4);
export const FOREIGN_SCHOOL = id(5);
export const LEARNER = id(6);
export const OTHER_LEARNER = id(7);
export const CALENDAR = id(8);

/** Principals: who holds the capability, where, in which tenant. */
export const HOLDER = id(10);
export const NO_GRANT = id(11);
export const SIBLING_HOLDER = id(12);
export const FOREIGN_HOLDER = id(13);
export const TWO_SCHOOL_HOLDER = id(14);

export const PRINCIPALS: Record<string, { tenant: string; schools: string[] }> =
  {
    [HOLDER]: { tenant: TENANT, schools: [SCHOOL] },
    [NO_GRANT]: { tenant: TENANT, schools: [] },
    [SIBLING_HOLDER]: { tenant: TENANT, schools: [OTHER_SCHOOL] },
    [FOREIGN_HOLDER]: { tenant: OTHER_TENANT, schools: [FOREIGN_SCHOOL] },
    [TWO_SCHOOL_HOLDER]: { tenant: TENANT, schools: [SCHOOL, OTHER_SCHOOL] },
  };

const SCHOOL_TENANT: Record<string, string> = {
  [SCHOOL]: TENANT,
  [OTHER_SCHOOL]: TENANT,
  [FOREIGN_SCHOOL]: OTHER_TENANT,
};

export const KINDS = ['ACCEPTED_OFFER', 'EXISTING_ROSTER'];

/**
 * Seed a test-only root for the LIST_CURSOR purpose key. It lives here because
 * FR-020's source scan (common/fr-020-no-direct-secret-env.spec.ts) reads a
 * `*.repo-contract.test.ts` file as shipped source. The caller restores the env.
 */
export function seedTestCursorRoot(): void {
  process.env.ENCRYPTION_KEY = 'prerequisite-reads-db-root-0123456789ab';
}

export function record(n: number, change: Row = {}): Row {
  return {
    id: id(n),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    learner_id: LEARNER,
    prerequisite_kind: 'ACCEPTED_OFFER',
    authorized_at: SHAPE_NOW,
    consumed_at: null,
    consumed_by_membership_id: null,
    ...change,
  };
}

export function policy(change: Row = {}): Row {
  return {
    id: id(20),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    status: 'published',
    configuration: { prerequisite_kinds: KINDS },
    ...change,
  };
}

export function learner(learnerId: string, change: Row = {}): Row {
  return {
    id: learnerId,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    deleted_at: null,
    current_status: 'active',
    ...change,
  };
}

export function cohort(n: number): Row {
  return {
    id: id(n),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    status: 'published',
    calendar_version_id: CALENDAR,
  };
}

/** The `id: { gt }` keyset bound, which the shared WHERE fake does not model. */
function selects(row: Row, where: Row): boolean {
  const { id: idWhere, ...rest } = where;
  if (idWhere === undefined) return matches(row, rest);
  if (typeof idWhere !== 'object' || idWhere === null) {
    return row.id === idWhere && matches(row, rest);
  }
  if ('gt' in idWhere && !(String(row.id) > String(idWhere.gt))) return false;
  return matches(row, rest);
}

export function fixtures() {
  const store = enrolmentShapeTx({
    ...openPeriodSeed(TENANT, SCHOOL, CALENDAR),
    students: [learner(LEARNER), learner(OTHER_LEARNER)],
    enrolment_prerequisite_policy_versions: [policy()],
    enrolment_prerequisite_records: [],
    enrolment_memberships: [],
    academic_cohort_versions: [],
  });
  const recordsTable = store.tx.enrolment_prerequisite_records;
  const findMany = jest.fn(
    (args: { where: Row; orderBy: { id: 'asc' }; take: number }) => {
      // Rows come back in REVERSE id order unless the query asks for id order.
      const rows = store.tables.enrolment_prerequisite_records
        .filter((row) => selects(row, args.where))
        .sort((a, b) => (String(a.id) < String(b.id) ? 1 : -1));
      if (args.orderBy?.id === 'asc') rows.reverse();
      return Promise.resolve(
        rows.slice(0, args.take).map((row) => ({ ...row })),
      );
    },
  );
  const prisma = {
    ...store.tx,
    enrolment_prerequisite_records: { ...recordsTable, findMany },
    $transaction: (work: (tx: typeof store.tx) => Promise<unknown>) =>
      work(store.tx),
    access_grants: {
      findMany: ({ where }: { where: Row }) => {
        const holder = PRINCIPALS[String(where.principal_id)];
        return Promise.resolve(
          holder?.tenant === where.tenant_id
            ? holder.schools.map((school) => ({
                id: `grant-${String(where.principal_id)}-${school}`,
                organization_id: school,
                role: 'school_administrator',
              }))
            : [],
        );
      },
    },
    access_grant_revocations: { findMany: () => Promise.resolve([]) },
    organizations: {
      ...store.tx.organizations,
      findMany: ({
        where,
      }: {
        where: { tenant_id: string; id: { in: string[] } };
      }) =>
        Promise.resolve(
          where.id.in
            .filter((school) => SCHOOL_TENANT[school] === where.tenant_id)
            .map((school) => ({
              id: school,
              type: 'school',
              is_active: true,
              archived_at: null,
            })),
        ),
    },
    schools: { findMany: () => Promise.resolve([]) },
  };
  return { store, prisma, findMany };
}
