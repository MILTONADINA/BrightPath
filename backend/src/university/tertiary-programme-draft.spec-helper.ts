import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { programmeDb } from '../institution-rules/academic-programme.spec-helper';

/**
 * In-memory Prisma double for the programme draft writer specs: the tertiary
 * tables the writer touches, composed with the academic-programme tables that
 * the real STRUCT-PROG-004 lookup reads. `$transaction` rolls every writer
 * table back when the callback throws, so a refusal is checked for zero writes.
 */

export type Row = Record<string, unknown>;

export interface State {
  programmes: Row[];
  courses: Row[];
  schools: Row[];
  audit: Row[];
  seq: number;
}

export const TENANT = '7e000000-0000-4000-8000-000000000001';
export const OTHER_TENANT = '7e000000-0000-4000-8000-000000000002';
export const ACTOR = 'ac000000-0000-4000-8000-000000000001';
export const SCHOOL = '5c000000-0000-4000-8000-00000000000a';
export const OTHER_SCHOOL = '5c000000-0000-4000-8000-00000000000b';
export const FOREIGN_SCHOOL = '5c000000-0000-4000-8000-00000000000c';

const uid = (n: number) =>
  `a9000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
/** Academic-programmes records, named for what the lookup finds. */
export const PROGRAMME = uid(1);
export const SECOND_PROGRAMME = uid(2);
export const OTHER_SCHOOL_PROGRAMME = uid(3);
export const FOREIGN_PROGRAMME = uid(4);
export const UNPUBLISHED_PROGRAMME = uid(5);
export const FUTURE_PROGRAMME = uid(6);
export const CLOSED_PROGRAMME = uid(7);
export const UNKNOWN_PROGRAMME = uid(99);

interface Seed {
  id: string;
  tenant: string;
  school: string;
  /** No publication when absent. */
  from?: string;
  offered?: boolean;
}

const SEEDS: Seed[] = [
  { id: PROGRAMME, tenant: TENANT, school: SCHOOL, from: '2026-01-01' },
  { id: SECOND_PROGRAMME, tenant: TENANT, school: SCHOOL, from: '2026-01-01' },
  {
    id: OTHER_SCHOOL_PROGRAMME,
    tenant: TENANT,
    school: OTHER_SCHOOL,
    from: '2026-01-01',
  },
  {
    id: FOREIGN_PROGRAMME,
    tenant: OTHER_TENANT,
    school: FOREIGN_SCHOOL,
    from: '2026-01-01',
  },
  { id: UNPUBLISHED_PROGRAMME, tenant: TENANT, school: SCHOOL },
  {
    id: FUTURE_PROGRAMME,
    tenant: TENANT,
    school: SCHOOL,
    from: '2999-01-01',
  },
  {
    id: CLOSED_PROGRAMME,
    tenant: TENANT,
    school: SCHOOL,
    from: '2026-01-01',
    offered: false,
  },
];

export function programmeTables(): ReturnType<typeof programmeDb> {
  const published = SEEDS.filter((s) => s.from);
  return programmeDb({
    faculties: SEEDS.map((s) => ({
      id: `faculty-${s.id}`,
      tenant_id: s.tenant,
      organization_id: s.school,
    })),
    academic_departments: SEEDS.map((s) => ({
      id: `department-${s.id}`,
      tenant_id: s.tenant,
      faculty_id: `faculty-${s.id}`,
    })),
    academic_programs: SEEDS.map((s) => ({
      id: s.id,
      tenant_id: s.tenant,
      department_id: `department-${s.id}`,
      code: s.id.slice(-4),
      name: 'Programme',
    })),
    academic_programme_drafts: published.map((s) => ({
      id: `draft-${s.id}`,
      tenant_id: s.tenant,
      organization_id: s.school,
      programme_id: s.id,
      name: 'Programme',
      is_offered: s.offered ?? true,
    })),
    academic_programme_versions: published.map((s) => ({
      id: `version-${s.id}`,
      tenant_id: s.tenant,
      organization_id: s.school,
      programme_id: s.id,
      version_no: 1,
      draft_id: `draft-${s.id}`,
      effective_from: new Date(`${s.from}T00:00:00Z`),
    })),
  });
}

export function emptyState(): State {
  const course = (school: string, course_key: string) => ({
    tenant_id: TENANT,
    organization_id: school,
    course_key,
    version: 1,
  });
  return {
    programmes: [],
    courses: [
      course(SCHOOL, 'MTH101'),
      course(SCHOOL, 'PHY201'),
      course(OTHER_SCHOOL, 'CHM301'),
    ],
    schools: [
      { id: SCHOOL, tenant_id: TENANT },
      { id: OTHER_SCHOOL, tenant_id: TENANT },
    ],
    audit: [],
    seq: 0,
  };
}

function matches(row: Row, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond && typeof cond === 'object') {
      if ('in' in cond && Array.isArray(cond.in)) {
        return cond.in.includes(row[key]);
      }
      if ('not' in cond) return row[key] !== cond.not;
    }
    return row[key] === cond;
  });
}

export async function buildWriterPrisma(
  state: State,
  programmes?: Awaited<ReturnType<typeof programmeTables>>,
) {
  const tx = {
    ...(programmes ?? (await programmeTables())).prisma,
    organizations: {
      findFirst: ({ where }: { where: Row }) =>
        state.schools.find((s) => matches(s, where)) ?? null,
    },
    tertiary_course_versions: {
      findMany: ({ where }: { where: Row }) =>
        state.courses.filter((c) => matches(c, where)),
    },
    tertiary_programme_versions: {
      findFirst: ({ where }: { where: Row }) =>
        state.programmes.find((p) => matches(p, where)) ?? null,
      findMany: ({ where }: { where: Row }) =>
        state.programmes.filter((p) => matches(p, where)),
      create: ({ data }: { data: Row }) => {
        state.seq += 1;
        const row = { id: `programme-version-${state.seq}`, ...data };
        state.programmes.push(row);
        return row;
      },
    },
    ...auditFactsFake(),
    audit_logs: {
      create: ({ data }: { data: Row }) => {
        state.audit.push(data);
        return data;
      },
    },
  };
  return {
    $transaction: async (fn: (t: typeof tx) => Promise<unknown>) => {
      const snapshot = structuredClone(state);
      try {
        return await fn(tx);
      } catch (error) {
        Object.assign(state, snapshot);
        throw error;
      }
    },
  };
}
