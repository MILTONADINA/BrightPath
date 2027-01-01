// Test-only world for the submitted-register correction and reopen operations.
// Never imported by src. Every model applies the `where` it is sent, so a
// tenant, school or status predicate that the code drops changes the answer.
import { randomUUID } from 'node:crypto';
import { isDate } from 'node:util/types';
import { Prisma } from '@prisma/client';

export type Row = Record<string, unknown>;

export const ID = {
  TENANT: '10000000-0000-4000-8000-000000000001',
  OTHER_TENANT: '10000000-0000-4000-8000-000000000002',
  SCHOOL: '70000000-0000-4000-8000-000000000001',
  SIBLING: '70000000-0000-4000-8000-000000000002',
  CLASS: '80000000-0000-4000-8000-000000000001',
  RECORD: '81000000-0000-4000-8000-000000000001',
  ENTRY: '82000000-0000-4000-8000-000000000001',
  STUDENT: '90000000-0000-4000-8000-000000000001',
  UNMARKED_STUDENT: '90000000-0000-4000-8000-000000000002',
  MISSING: '99999999-0000-4000-8000-000000000000',
  /** Homeroom teacher of CLASS, teacher grant in SCHOOL. */
  TEACHER: 'b0000000-0000-4000-8000-000000000001',
  /** Teacher grant in SCHOOL, not assigned to CLASS. */
  OTHER_TEACHER: 'b0000000-0000-4000-8000-000000000002',
  /** Teacher grant in the sibling school only. */
  SIBLING_TEACHER: 'b0000000-0000-4000-8000-000000000003',
  /** Principal role row and school administrator grant in SCHOOL; teaches nothing. */
  HEAD: 'b0000000-0000-4000-8000-000000000004',
  /** Principal role row in SCHOOL with no grant at all. */
  LABEL_ONLY: 'b0000000-0000-4000-8000-000000000005',
  /** Principal role row and teacher grant in SCHOOL, teaches in CLASS. */
  TEACHING_HEAD: 'b0000000-0000-4000-8000-000000000006',
  /** Principal role row in SCHOOL, administrator grant in the sibling only. */
  SIBLING_HEAD: 'b0000000-0000-4000-8000-000000000007',
  /** School administrator grant in SCHOOL, no approver role row. */
  UNLABELLED_ADMIN: 'b0000000-0000-4000-8000-000000000008',
};

export const DAY_MS = 24 * 60 * 60 * 1000;

function isDateOrNull(value: unknown): value is Date | null {
  // structuredClone under jest returns another realm's Date: not instanceof.
  return value === null || isDate(value);
}

function comparable(value: unknown): number | string {
  return isDate(value) ? value.getTime() : String(value);
}

function same(a: unknown, b: unknown): boolean {
  if (isDateOrNull(a) && isDateOrNull(b)) return a?.getTime() === b?.getTime();
  return a === b;
}

function isRow(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fieldMatches(value: unknown, condition: unknown): boolean {
  if (!isRow(condition) || isDate(condition)) {
    return condition === null ? value == null : same(value, condition);
  }
  return Object.entries(condition).every(([op, want]) => {
    if (op === 'in') return Array.isArray(want) && want.includes(value);
    if (op === 'not') return !same(value ?? null, want);
    if (op === 'gt') return comparable(value) > comparable(want);
    if (op === 'gte') return comparable(value) >= comparable(want);
    if (op === 'lt') return comparable(value) < comparable(want);
    if (op === 'lte') return comparable(value) <= comparable(want);
    return isRow(value) && fieldMatches(value[op], want);
  });
}

export function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'OR') {
      return (condition as Row[]).some((branch) => matches(row, branch));
    }
    if (key === 'AND') {
      return (condition as Row[]).every((branch) => matches(row, branch));
    }
    return fieldMatches(row[key], condition);
  });
}

const UNIQUE: Record<string, string[][]> = {
  attendance_entry_corrections: [
    ['tenant_id', 'intent_id'],
    ['attendance_entry_id', 'version_no'],
  ],
  attendance_register_reopenings: [['tenant_id', 'intent_id']],
  attendance_correction_requests: [['tenant_id', 'intent_id']],
};

interface Query {
  where?: Row;
  data?: Row;
  take?: number;
  create?: Row;
  update?: Row;
  orderBy?: Record<string, 'asc' | 'desc'>;
  include?: Row;
}

function seed(): Record<string, Row[]> {
  const past = new Date(Date.now() - DAY_MS);
  const grant = (
    principal: string,
    organization: string,
    held = 'teacher',
  ): Row => ({
    id: randomUUID(),
    tenant_id: ID.TENANT,
    principal_id: principal,
    organization_id: organization,
    role: held,
    scope_kind: 'SCHOOL',
    status: 'ACTIVE',
    // The column's default; a test sets REQUIRED to ask for a second factor.
    mfa_condition: 'NONE',
    effective_from: past,
    effective_to: null,
  });
  const role = (user: string, organization: string, name: string): Row => ({
    user_id: user,
    tenant_id: ID.TENANT,
    organization_id: organization,
    role: name,
  });
  const school = (id: string): Row => ({
    id,
    tenant_id: ID.TENANT,
    type: 'school',
    is_active: true,
    archived_at: null,
  });
  return {
    access_grants: [
      grant(ID.TEACHER, ID.SCHOOL),
      grant(ID.OTHER_TEACHER, ID.SCHOOL),
      grant(ID.SIBLING_TEACHER, ID.SIBLING),
      grant(ID.HEAD, ID.SCHOOL, 'school_administrator'),
      grant(ID.TEACHING_HEAD, ID.SCHOOL),
      grant(ID.SIBLING_HEAD, ID.SIBLING, 'school_administrator'),
      grant(ID.UNLABELLED_ADMIN, ID.SCHOOL, 'school_administrator'),
    ],
    access_grant_revocations: [],
    organizations: [school(ID.SCHOOL), school(ID.SIBLING)],
    user_roles: [
      role(ID.TEACHER, ID.SCHOOL, 'teacher'),
      role(ID.OTHER_TEACHER, ID.SCHOOL, 'teacher'),
      role(ID.SIBLING_TEACHER, ID.SIBLING, 'teacher'),
      role(ID.HEAD, ID.SCHOOL, 'principal'),
      role(ID.LABEL_ONLY, ID.SCHOOL, 'principal'),
      role(ID.TEACHING_HEAD, ID.SCHOOL, 'principal'),
      role(ID.SIBLING_HEAD, ID.SCHOOL, 'principal'),
      role(ID.UNLABELLED_ADMIN, ID.SCHOOL, 'teacher'),
    ],
    classes: [
      {
        id: ID.CLASS,
        tenant_id: ID.TENANT,
        organization_id: ID.SCHOOL,
        class_teacher_id: 'staff-teacher',
        name: 'Grade 4',
      },
    ],
    staff: [
      {
        id: 'staff-teacher',
        organization_id: ID.SCHOOL,
        tenant_id: ID.TENANT,
        user_id: ID.TEACHER,
        deleted_at: null,
      },
    ],
    class_sections: [],
    timetable_entries: [],
    students: [
      {
        id: ID.STUDENT,
        tenant_id: ID.TENANT,
        deleted_at: null,
        profile_id: null,
        first_name: 'Test',
        last_name: 'Learner',
      },
    ],
    student_enrollments: [
      {
        student_id: ID.STUDENT,
        tenant_id: ID.TENANT,
        class_sections: { class_id: ID.CLASS, tenant_id: ID.TENANT },
        enrollment_date: new Date('2020-01-01'),
        completion_date: null,
        deleted_at: null,
      },
    ],
    class_subjects: [
      {
        id: 'head-subject',
        tenant_id: ID.TENANT,
        teacher_id: ID.TEACHING_HEAD,
        class_sections: { class_id: ID.CLASS, tenant_id: ID.TENANT },
      },
    ],
    schools: [
      { id: 'school-row', tenant_id: ID.TENANT, organization_id: ID.SCHOOL },
    ],
    attendance_records: [
      {
        id: ID.RECORD,
        tenant_id: ID.TENANT,
        organization_id: ID.SCHOOL,
        class_id: ID.CLASS,
        date: new Date(past.toISOString().slice(0, 10)),
        status: 'submitted',
        notes: null,
        marked_at: past,
        updated_at: past,
      },
    ],
    attendance_entries: [
      {
        id: ID.ENTRY,
        tenant_id: ID.TENANT,
        organization_id: ID.SCHOOL,
        attendance_record_id: ID.RECORD,
        student_id: ID.STUDENT,
        status: 'present',
        notes: null,
        updated_at: past,
      },
    ],
    attendance_policy_versions: [
      {
        id: 'policy-1',
        tenant_id: ID.TENANT,
        organization_id: ID.SCHOOL,
        status: 'published',
        configuration: { correction_window_days: 7 },
      },
    ],
    attendance_entry_corrections: [],
    attendance_register_reopenings: [],
    attendance_correction_requests: [],
    audit_logs: [],
    audit_facts: [],
    // The tenant-local day of the teaching-assignment rule (feature 31 FR-002).
    tenants: [{ id: ID.TENANT, timezone: 'Africa/Nairobi' }],
    // Every teaching actor is live, so a refusal comes from the assignment.
    profiles: [ID.TEACHER, ID.OTHER_TEACHER, ID.TEACHING_HEAD].map((id) => ({
      id,
      tenant_id: ID.TENANT,
      status: 'active',
      archived_at: null,
    })),
  };
}

/** The tables, and a Prisma double over them that rolls back a failed unit. */
export function correctionWorld() {
  const tables = seed();
  /** Runs once, just before the next register UPDATE is evaluated. */
  const hooks: { beforeRegisterUpdate?: () => void } = {};
  const rowsOf = (name: string) => tables[name];

  function model(name: string) {
    const find = ({ where, orderBy, include, take }: Query) => {
      let found = rowsOf(name).filter((row) => matches(row, where));
      if (orderBy) {
        const [[key, direction]] = Object.entries(orderBy);
        const sign = direction === 'asc' ? 1 : -1;
        found = [...found].sort((a, b) =>
          comparable(a[key]) > comparable(b[key]) ? sign : -sign,
        );
      }
      return found.slice(0, take).map((row) => {
        const copy = structuredClone(row);
        if (include?.attendance_entries) {
          copy.attendance_entries = structuredClone(
            tables.attendance_entries.filter(
              (entry) => entry.attendance_record_id === row.id,
            ),
          );
        }
        return copy;
      });
    };
    return {
      findFirst: jest.fn((query: Query) =>
        Promise.resolve(find(query)[0] ?? null),
      ),
      findMany: jest.fn((query: Query) => Promise.resolve(find(query))),
      findUnique: jest.fn((query: Query) =>
        Promise.resolve(find(query)[0] ?? null),
      ),
      create: jest.fn(({ data = {} }: Query) => {
        const row: Row = { id: randomUUID(), ...data };
        if (name === 'attendance_entry_corrections') {
          row.corrected_at = new Date();
        }
        if (name === 'attendance_register_reopenings') {
          row.reopened_at = new Date();
        }
        if (name === 'attendance_correction_requests') {
          Object.assign(row, {
            requested_at: new Date(),
            state: 'pending',
            decided_by: null,
            decision_intent_id: null,
            decision_reason: null,
          });
        }
        // The migration's partial index: one waiting request per mark.
        const waiting =
          name === 'attendance_correction_requests' &&
          rowsOf(name).some(
            (other) =>
              other.state === 'pending' &&
              other.attendance_record_id === row.attendance_record_id &&
              other.student_id === row.student_id,
          );
        const taken =
          waiting ||
          (UNIQUE[name] ?? []).some((keys) =>
            rowsOf(name).some((other) =>
              keys.every((key) => other[key] === row[key]),
            ),
          );
        if (taken) {
          return Promise.reject(
            new Prisma.PrismaClientKnownRequestError('unique violation', {
              code: 'P2002',
              clientVersion: 'test',
            }),
          );
        }
        rowsOf(name).push(row);
        return Promise.resolve(structuredClone(row));
      }),
      update: jest.fn(({ where, data = {} }: Query) => {
        const row = rowsOf(name).find((candidate) => matches(candidate, where));
        Object.assign(
          row as Row,
          Object.fromEntries(
            Object.entries(data).filter(([, value]) => value !== undefined),
          ),
        );
        return Promise.resolve(structuredClone(row));
      }),
      // Only the entry's compound key is upserted here; as in Prisma, an
      // undefined value leaves the column as it is.
      upsert: jest.fn(({ where = {}, create = {}, update = {} }: Query) => {
        const { attendance_record_id_student_id: pair, ...rest } = where;
        const hit = rowsOf(name).find((row) =>
          matches(row, { ...rest, ...(pair as Row) }),
        );
        const data = Object.fromEntries(
          Object.entries(hit ? update : create).filter(
            ([, value]) => value !== undefined,
          ),
        );
        const row = hit ?? { id: randomUUID() };
        Object.assign(row, data);
        if (!hit) rowsOf(name).push(row);
        return Promise.resolve(structuredClone(row));
      }),
      updateMany: jest.fn(({ where, data = {} }: Query) => {
        if (name === 'attendance_records') {
          hooks.beforeRegisterUpdate?.();
          hooks.beforeRegisterUpdate = undefined;
        }
        const hit = rowsOf(name).filter((row) => matches(row, where));
        hit.forEach((row) => Object.assign(row, data));
        return Promise.resolve({ count: hit.length });
      }),
    };
  }

  const prisma: Row = Object.fromEntries(
    Object.keys(tables).map((name) => [name, model(name)]),
  );
  prisma.$executeRaw = jest.fn().mockResolvedValue(0);
  // Only the second-factor read is raw: no elevation unless a test gives one.
  prisma.$queryRaw = jest.fn().mockResolvedValue([]);
  prisma.$transaction = jest.fn(async (unit: (tx: Row) => Promise<unknown>) => {
    const before = structuredClone(tables);
    try {
      return await unit(prisma);
    } catch (error) {
      for (const name of Object.keys(tables)) {
        tables[name].splice(0, tables[name].length, ...before[name]);
      }
      throw error;
    }
  });

  /** One more live school grant for a person of the world. */
  const addGrant = (principal: string, organization: string, held: string) =>
    tables.access_grants.push({
      ...tables.access_grants[0],
      id: randomUUID(),
      principal_id: principal,
      organization_id: organization,
      role: held,
    });

  return {
    prisma,
    tables,
    hooks,
    grant: addGrant,
    register: () => tables.attendance_records[0],
    entry: () => tables.attendance_entries[0],
    corrections: () => tables.attendance_entry_corrections,
    reopenings: () => tables.attendance_register_reopenings,
  };
}

export type CorrectionWorld = ReturnType<typeof correctionWorld>;
