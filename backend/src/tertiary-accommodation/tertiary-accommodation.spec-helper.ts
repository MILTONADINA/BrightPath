/**
 * Test support for the tertiary accommodation specs: a stateful in-memory
 * Prisma double. WHERE clauses go through the shared `matches` evaluator, so a
 * dropped tenant or school predicate lets a foreign row through. Advisory
 * locks are real per-key mutexes held until the transaction ends, and every
 * call yields, so a read made before the lock shows up as a double booking.
 * A transaction that throws is undone.
 */
import { Prisma } from '@prisma/client';
import { matches, type Row } from '../common/testing/in-memory-where';

export const TENANT = '10000000-0000-4000-8000-000000000001';
export const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
export const SCHOOL = '20000000-0000-4000-8000-000000000001';
export const SIBLING = '20000000-0000-4000-8000-000000000002';
export const ACTOR = '30000000-0000-4000-8000-000000000001';
export const YEAR = '40000000-0000-4000-8000-000000000001';
export const OTHER_YEAR = '40000000-0000-4000-8000-000000000002';
export const SEMESTER = '50000000-0000-4000-8000-000000000001';
export const NEXT_SEMESTER = '50000000-0000-4000-8000-000000000002';
export const TERM = '51000000-0000-4000-8000-000000000001';
export const NEXT_TERM = '51000000-0000-4000-8000-000000000002';
export const VERSION = '60000000-0000-4000-8000-000000000001';
export const LINE_FEE = '60000000-0000-4000-8000-000000000009';

/** Deterministic learner and programme-enrolment ids, 1-based. */
export const student = (n: number) =>
  `70000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const enrolment = (n: number) =>
  `80000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const UNIQUES: Record<string, string[][]> = {
  university_hostels: [['tenant_id', 'organization_id', 'hostel_code']],
  hostel_rooms: [['hostel_id', 'room_number']],
  hostel_allocations: [['hostel_room_id', 'bed_number', 'semester_id']],
  invoices: [['id'], ['tenant_id', 'invoice_number']],
};

const TABLES = [
  // FR-017: no grant row is stored, so the real reader admits nobody.
  'access_grants',
  'access_grant_revocations',
  'hostel_authors',
  'hostel_changes',
  'organizations',
  'university_hostels',
  'hostel_rooms',
  'hostel_allocations',
  'students',
  'student_program_enrollments',
  'semesters',
  'terms',
  'fee_structures',
  'finance_fee_items',
  'finance_fee_additions',
  'invoice_items',
  'fee_policy_versions',
  'invoices',
  'audit_logs',
  'tenants',
] as const;
type Table = (typeof TABLES)[number];

interface FindArgs {
  where?: Row;
  orderBy?: Row | Row[];
  take?: number;
  skip?: number;
  cursor?: { id: string };
}

/** The error Prisma raises for a unique key. */
const uniqueViolation = (table: string) =>
  new Prisma.PrismaClientKnownRequestError(`unique ${table}`, {
    code: 'P2002',
    clientVersion: 'test',
  });

const tick = () => new Promise<void>((done) => setImmediate(done));

/** Orders the only two kinds of sort key the services use: dates and ids. */
function compare(a: unknown, b: unknown): number {
  if (a instanceof Date && b instanceof Date) {
    return a.getTime() - b.getTime();
  }
  if (typeof a === 'string' && typeof b === 'string') {
    return a.localeCompare(b);
  }
  return 0;
}

/**
 * The two filters these services send that the shared evaluator does not model:
 * a literal case-insensitive `equals` (ILIKE with its metacharacters escaped)
 * and `NOT` of a string prefix. Any other shape still reaches the evaluator,
 * which throws rather than ignoring it.
 */
function accommodationMatches(view: Row, where: Row): boolean {
  // A retry constructs fresh Date objects; SQL compares their values.
  for (const field of ['stay_starts_on', 'stay_ends_on']) {
    const expected = where[field];
    if (!(expected instanceof Date)) continue;
    const stored = view[field];
    if (!(stored instanceof Date) || compare(stored, expected) !== 0) {
      return false;
    }
    return accommodationMatches(view, { ...where, [field]: undefined });
  }
  // `notIn` on an invoice status, at the top or behind `invoices.is`.
  const nested = (where.invoices as { is?: Row } | undefined)?.is;
  const status = where.status as { notIn?: unknown[] } | undefined;
  if (status?.notIn) {
    if (status.notIn.includes(view.status ?? null)) return false;
    return accommodationMatches(view, { ...where, status: undefined });
  }
  if (nested) {
    const inner = view.invoices as Row;
    return (
      accommodationMatches(inner, nested) &&
      matches(view, { ...where, invoices: undefined })
    );
  }
  const { NOT, bed_number: bed, ...rest } = where;
  if (NOT !== undefined) {
    const [[field, filter]] = Object.entries(NOT as Row);
    const { startsWith } = filter as { startsWith: string };
    const value = view[field];
    if (typeof value === 'string' && value.startsWith(startsWith)) return false;
  }
  const insensitive = bed as { equals?: string; mode?: string } | null;
  if (insensitive?.mode !== 'insensitive') {
    return matches(view, { ...rest, bed_number: bed });
  }
  // An unescaped wildcard would match more than the literal: refuse to model it.
  const literal = String(insensitive.equals);
  if (/(?<!\\)[%_]/.test(literal)) throw new Error('Unescaped ILIKE wildcard');
  return (
    typeof view.bed_number === 'string' &&
    view.bed_number.toLowerCase() ===
      literal.replace(/\\(.)/g, '$1').toLowerCase() &&
    matches(view, rest)
  );
}

export class AccommodationStore {
  readonly rows = Object.fromEntries(
    TABLES.map((name) => [name, [] as Row[]]),
  ) as Record<Table, Row[]>;
  readonly locks: string[] = [];
  /** The table of every `findMany`, so a spec can prove none was needed. */
  readonly listed: string[] = [];
  private readonly queues = new Map<string, Promise<void>>();
  private sequence = 0;
  /** Set to a table name to make its next create fail (atomicity proof). */
  failCreateOf: Table | null = null;

  get client(): object {
    return {
      ...this.delegates(),
      $transaction: <T>(work: (tx: object) => Promise<T>) =>
        this.transaction(work),
    };
  }

  private async transaction<T>(work: (tx: object) => Promise<T>): Promise<T> {
    const undo: Array<() => void> = [];
    const held = new Map<string, () => void>();
    const lock = async (key: string) => {
      this.locks.push(key);
      if (held.has(key)) return;
      const before = this.queues.get(key) ?? Promise.resolve();
      let release: () => void = () => undefined;
      const mine = new Promise<void>((done) => (release = done));
      this.queues.set(
        key,
        before.then(() => mine),
      );
      await before;
      held.set(key, release);
    };
    const tx = {
      ...this.delegates(undo),
      $executeRaw: async (query: Prisma.Sql) => {
        await lock(String(query.values[0]));
        return 1;
      },
      $queryRaw: async (query: Prisma.Sql) => {
        await tick();
        if (query.sql.includes('public.students')) {
          const [id, tenant, ...schools] = query.values;
          return this.rows.students
            .filter(
              (s) =>
                s.id === id &&
                s.tenant_id === tenant &&
                !s.deleted_at &&
                schools.includes(s.organization_id),
            )
            .map((s) => ({ id: s.id }));
        }
        await lock(`finance:${String(query.values[0])}`);
        return [{ locked: true }];
      },
    };
    try {
      return await work(tx);
    } catch (error) {
      for (const revert of undo.reverse()) revert();
      throw error;
    } finally {
      for (const release of held.values()) release();
    }
  }

  private hydrate(table: Table, row: Row): Row {
    const find = (name: Table, id: unknown) => {
      const found = this.rows[name].find((r) => r.id === id);
      return found ? this.hydrate(name, found) : null;
    };
    if (table === 'invoices') {
      return {
        ...row,
        fee_policy_versions: find(
          'fee_policy_versions',
          row.fee_policy_version_id,
        ),
      };
    }
    if (table === 'hostel_rooms') {
      return {
        ...row,
        university_hostels: find('university_hostels', row.hostel_id),
      };
    }
    if (table === 'hostel_allocations') {
      return {
        ...row,
        hostel_rooms: find('hostel_rooms', row.hostel_room_id),
        student_program_enrollments: find(
          'student_program_enrollments',
          row.student_program_enrollment_id,
        ),
      };
    }
    if (table === 'student_program_enrollments') {
      return { ...row, students: find('students', row.student_id) };
    }
    return { ...row };
  }

  private select(table: Table, args: FindArgs = {}): Row[] {
    const stored =
      table === 'invoice_items'
        ? this.rows.invoices.flatMap((invoice) =>
            ((invoice.invoiceItems ?? []) as Row[]).map((item, at) => ({
              source_fee_item_id: null,
              ...item,
              id: `${String(invoice.id)}-${at}`,
              invoices: this.hydrate('invoices', invoice),
            })),
          )
        : this.rows[table];
    let found = stored
      .map((row) => this.hydrate(table, row))
      .filter((view) => accommodationMatches(view, args.where ?? {}));
    const order = [args.orderBy ?? []].flat();
    found.sort((a, b) => {
      for (const clause of order) {
        const [field, direction] = Object.entries(clause)[0];
        const by = compare(a[field], b[field]);
        if (by !== 0) return direction === 'desc' ? -by : by;
      }
      return 0;
    });
    if (args.cursor) {
      const at = found.findIndex((r) => r.id === args.cursor?.id);
      found = at < 0 ? [] : found.slice(at);
    }
    found = found.slice(args.skip ?? 0);
    return args.take === undefined ? found : found.slice(0, args.take);
  }

  private clash(table: Table, candidate: Row, self?: Row): boolean {
    return (UNIQUES[table] ?? []).some(
      (columns) =>
        columns.every(
          (c) => candidate[c] !== null && candidate[c] !== undefined,
        ) &&
        this.rows[table].some(
          (r) => r !== self && columns.every((c) => r[c] === candidate[c]),
        ),
    );
  }

  private write(table: Table, row: Row, data: Row, undo?: Array<() => void>) {
    const next: Row = { ...row };
    for (const [key, value] of Object.entries(data)) {
      const op = value as { increment?: number; decrement?: number } | null;
      if (op && typeof op === 'object' && typeof op.increment === 'number') {
        next[key] = Number(row[key] ?? 0) + op.increment;
      } else if (
        op &&
        typeof op === 'object' &&
        typeof op.decrement === 'number'
      ) {
        next[key] = Number(row[key] ?? 0) - op.decrement;
      } else if (value !== undefined) {
        next[key] = value;
      }
    }
    if (this.clash(table, next, row)) {
      throw uniqueViolation(table);
    }
    const before = { ...row };
    undo?.push(() => Object.assign(row, before));
    Object.assign(row, next);
  }

  private delegates(undo?: Array<() => void>): Record<string, object> {
    return Object.fromEntries(
      TABLES.map((table) => [
        table,
        {
          findFirst: async (args?: FindArgs) => {
            await tick();
            return this.select(table, args)[0] ?? null;
          },
          findUnique: async (args?: FindArgs) => {
            await tick();
            return this.select(table, args)[0] ?? null;
          },
          findMany: async (args?: FindArgs) => {
            await tick();
            this.listed.push(table);
            return this.select(table, args);
          },
          count: async (args?: FindArgs) => {
            await tick();
            return this.select(table, { where: args?.where }).length;
          },
          create: async ({ data }: { data: Row }) => {
            await tick();
            if (this.failCreateOf === table) throw new Error(`${table} down`);
            const items = data.invoiceItems as { create: Row[] } | undefined;
            const row: Row = {
              id: `90000000-0000-4000-8000-${String(++this.sequence).padStart(12, '0')}`,
              created_at: new Date(1_800_000_000_000 + this.sequence),
              ...data,
              ...(items ? { invoiceItems: items.create } : {}),
            };
            if (this.clash(table, row)) {
              throw uniqueViolation(table);
            }
            this.rows[table].push(row);
            undo?.push(() => {
              this.rows[table].splice(this.rows[table].indexOf(row), 1);
            });
            return this.hydrate(table, row);
          },
          update: async ({ where, data }: { where: Row; data: Row }) => {
            await tick();
            const row = this.rows[table].find((r) =>
              matches(this.hydrate(table, r), where),
            );
            if (!row) {
              throw Object.assign(new Error('missing'), { code: 'P2025' });
            }
            this.write(table, row, data, undo);
            return this.hydrate(table, row);
          },
          updateMany: async ({ where, data }: { where: Row; data: Row }) => {
            await tick();
            const hit = this.rows[table].filter((r) =>
              matches(this.hydrate(table, r), where),
            );
            for (const row of hit) this.write(table, row, data, undo);
            return { count: hit.length };
          },
        },
      ]),
    );
  }

  /**
   * One tenant with two leaf schools, two semesters of one year, `learners`
   * live learners of SCHOOL with active programme enrolments, and one
   * published all-grades accommodation fee-policy version.
   */
  static seeded(learners = 4): AccommodationStore {
    const store = new AccommodationStore();
    const scope = { tenant_id: TENANT };
    store.rows.tenants.push({ id: TENANT, timezone: 'Africa/Nairobi' });
    for (const id of [SCHOOL, SIBLING]) {
      store.rows.organizations.push({
        id,
        ...scope,
        type: 'school',
        is_active: true,
        archived_at: null,
      });
    }
    for (const [id, term, from, to] of [
      [SEMESTER, TERM, '2026-01-05', '2026-04-30'],
      [NEXT_SEMESTER, NEXT_TERM, '2026-05-04', '2026-08-28'],
    ]) {
      const days = { start_date: new Date(from), end_date: new Date(to) };
      const year = { ...scope, academic_year_id: YEAR, ...days };
      store.rows.semesters.push({ id, ...year });
      store.rows.terms.push({ id: term, ...year });
    }
    store.rows.fee_structures.push({
      id: LINE_FEE,
      ...scope,
      organization_id: SCHOOL,
      name: 'Hostel, one semester',
      category: 'accommodation',
      billing_frequency: 'per_term',
      currency: 'KES',
      grade_level_id: null,
      lineage_id: null,
    });
    for (let n = 1; n <= learners; n += 1) {
      store.rows.students.push({
        id: student(n),
        ...scope,
        organization_id: SCHOOL,
        deleted_at: null,
      });
      store.rows.student_program_enrollments.push({
        id: enrolment(n),
        ...scope,
        student_id: student(n),
        status: 'active',
      });
    }
    store.rows.fee_policy_versions.push(accommodationVersion());
    return store;
  }
}

export function accommodationVersion(overrides: Row = {}): Row {
  return {
    id: VERSION,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    status: 'published',
    version_no: 1,
    academic_year_id: YEAR,
    cohort_grade_level_id: null,
    cohort_all_grades: true,
    currency: 'KES',
    due_rule: 'days_after_issue',
    due_offset: 14,
    lines: [
      {
        fee_structure_id: LINE_FEE,
        name: 'Hostel, one semester',
        category: 'accommodation',
        amount: '18500.50',
        billing_frequency: 'per_term',
      },
    ],
    ...overrides,
  };
}

/** The version of a draft hostel as its screen would have read it. */
export const seen = (store: AccommodationStore, hostelId: string): number =>
  Number(
    store.rows.university_hostels.find((row) => row.id === hostelId)?.version ??
      0,
  );
