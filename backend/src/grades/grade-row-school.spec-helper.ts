/**
 * One in-memory school pair for the legacy `grades` writers (BM-079). The
 * matcher is strict: a predicate on a column or a relation that the row does
 * not satisfy excludes the row, so a NULL school stays invisible to a
 * school-scoped read exactly as it does in the database.
 */
export type Row = Record<string, unknown>;

const OPERATORS = ['in', 'not', 'lt', 'lte', 'gt', 'gte', 'equals'];

export function matches(row: unknown, where: Row | undefined): boolean {
  if (!where) return true;
  if (!row || typeof row !== 'object') return false;
  const record = row as Row;
  return Object.entries(where).every(([key, want]) => {
    if (want === undefined) return true;
    if (key === 'AND')
      return ([] as Row[]).concat(want as Row).every((w) => matches(record, w));
    if (key === 'OR') return (want as Row[]).some((w) => matches(record, w));
    if (key === 'NOT') return !matches(record, want as Row);
    const have = record[key];
    if (want === null) return have === null || have === undefined;
    if (typeof want !== 'object' || want instanceof Date) return have === want;
    const ops = want as Row;
    if ('is' in ops) return matches(have, ops.is as Row);
    if ('some' in ops)
      return ((have as Row[]) ?? []).some((h) => matches(h, ops.some as Row));
    if (!Object.keys(ops).some((k) => OPERATORS.includes(k)))
      return matches(have, ops);
    const time = (v: unknown) =>
      (v instanceof Date ? v.getTime() : v) as number;
    if ('equals' in ops && have !== ops.equals) return false;
    if ('in' in ops && !(ops.in as unknown[]).includes(have)) return false;
    if ('not' in ops) {
      if (ops.not === null) return have !== null && have !== undefined;
      if (have === ops.not) return false;
    }
    if (['lt', 'lte', 'gt', 'gte'].some((k) => k in ops)) {
      if (have === null || have === undefined) return false;
      if ('lt' in ops && !(time(have) < time(ops.lt))) return false;
      if ('lte' in ops && !(time(have) <= time(ops.lte))) return false;
      if ('gt' in ops && !(time(have) > time(ops.gt))) return false;
      if ('gte' in ops && !(time(have) >= time(ops.gte))) return false;
    }
    return true;
  });
}

export const T = '10000000-0000-4000-8000-000000000001';
export const ID = {
  schoolA: '20000000-0000-4000-8000-00000000000a',
  schoolB: '20000000-0000-4000-8000-00000000000b',
  classA: '21000000-0000-4000-8000-00000000000a',
  classB: '21000000-0000-4000-8000-00000000000b',
  sectionA: '22000000-0000-4000-8000-00000000000a',
  sectionB: '22000000-0000-4000-8000-00000000000b',
  /** A section with neither a class nor a program that names a school. */
  sectionOrphan: '22000000-0000-4000-8000-00000000000f',
  subject: '23000000-0000-4000-8000-00000000000a',
  department: '26000000-0000-4000-8000-00000000000a',
  term: '24000000-0000-4000-8000-00000000000a',
  assessment: '25000000-0000-4000-8000-00000000000a',
  assessmentSync: '25000000-0000-4000-8000-00000000000b',
  teacher: '30000000-0000-4000-8000-000000000001',
  head: '30000000-0000-4000-8000-000000000002',
  grantOnly: '30000000-0000-4000-8000-000000000003',
  learner: '40000000-0000-4000-8000-000000000001',
  otherLearner: '40000000-0000-4000-8000-000000000002',
  syncGrade: '50000000-0000-4000-8000-000000000001',
};

const past = new Date(Date.now() - 86_400_000);

function grant(principal: string, role = 'teacher'): Row {
  return {
    id: `60000000-0000-4000-8000-${principal.slice(-12)}`,
    tenant_id: T,
    scope_kind: 'SCHOOL',
    organization_id: ID.schoolA,
    principal_id: principal,
    role,
    status: 'ACTIVE',
    effective_from: past,
    effective_to: null,
  };
}

export function seedGradeSchools() {
  const school = (id: string) => ({
    id,
    tenant_id: T,
    type: 'school',
    is_active: true,
    archived_at: null,
  });
  const section = (id: string, classId: string, org: string | null) => ({
    id,
    tenant_id: T,
    class_id: org ? classId : null,
    classes: org ? { id: classId, organization_id: org } : null,
    programs: null,
  });
  const sections = [
    section(ID.sectionA, ID.classA, ID.schoolA),
    section(ID.sectionB, ID.classB, ID.schoolB),
    section(ID.sectionOrphan, ID.classA, null),
  ];
  const assessment = (id: string) => ({
    id,
    tenant_id: T,
    organization_id: ID.schoolA,
    subject_id: ID.subject,
    term_id: ID.term,
    class_section_id: ID.classA,
    classes: { id: ID.classA, organization_id: ID.schoolA },
    max_marks: 100,
    is_published: false,
    created_by: ID.teacher,
    subjects: {
      tenant_id: T,
      departments: { tenant_id: T, organization_id: ID.schoolA },
    },
  });
  const person = (id: string) => ({
    id,
    tenant_id: T,
    organization_id: ID.schoolA,
    school_id: null,
    status: 'active',
    must_change_password: false,
    updated_at: null,
  });
  const role = (userId: string, name: string) => ({
    user_id: userId,
    tenant_id: T,
    organization_id: ID.schoolA,
    role: name,
  });
  const tables: Record<string, Row[]> = {
    tenants: [
      {
        id: T,
        status: 'active',
        is_active: true,
        subscription_status: 'active',
        timezone: 'UTC',
      },
    ],
    public_users: [ID.teacher, ID.head, ID.grantOnly].map((id) => ({
      id,
      tenant_id: T,
      status: 'active',
      deleted_at: null,
    })),
    tenant_security_settings: [{ tenant_id: T, require_mfa: false }],
    organizations: [school(ID.schoolA), school(ID.schoolB)],
    profiles: [ID.teacher, ID.head, ID.grantOnly].map(person),
    user_roles: [role(ID.teacher, 'teacher'), role(ID.head, 'principal')],
    access_grants: [
      grant(ID.teacher),
      grant(ID.grantOnly),
      grant(ID.head, 'school_administrator'),
    ],
    access_grant_revocations: [],
    class_sections: sections,
    classes: [
      { id: ID.classA, tenant_id: T, organization_id: ID.schoolA },
      { id: ID.classB, tenant_id: T, organization_id: ID.schoolB },
    ],
    class_subjects: [ID.teacher, ID.grantOnly].map((teacher_id) => ({
      id: `70000000-0000-4000-8000-${teacher_id.slice(-12)}`,
      tenant_id: T,
      teacher_id,
      subject_id: ID.subject,
      class_section_id: ID.sectionA,
      effective_to: null,
      class_sections: sections[0],
    })),
    students: [ID.learner, ID.otherLearner].map((id) => ({
      id,
      tenant_id: T,
      organization_id: ID.schoolA,
      deleted_at: null,
    })),
    student_enrollments: [ID.learner, ID.otherLearner].map((student_id) => ({
      id: `80000000-0000-4000-8000-${student_id.slice(-12)}`,
      tenant_id: T,
      student_id,
      class_section_id: ID.sectionA,
      term_id: ID.term,
      status: 'enrolled',
      deleted_at: null,
      class_sections: sections[0],
    })),
    subjects: [
      {
        id: ID.subject,
        tenant_id: T,
        department_id: ID.department,
        departments: { tenant_id: T, organization_id: ID.schoolA },
      },
    ],
    terms: [{ id: ID.term, tenant_id: T }],
    assessments: [assessment(ID.assessment), assessment(ID.assessmentSync)],
    grades: [],
  };
  return tables;
}

/** Relations a grade row is read through. */
function joined(tables: Record<string, Row[]>, row: Row): Row {
  const find = (name: string, id: unknown) =>
    (tables[name] ?? []).find((r) => r.id === id) ?? null;
  return {
    ...row,
    class_sections: find('class_sections', row.class_section_id),
    students: find('students', row.student_id),
    subjects: find('subjects', row.subject_id),
    assessments: find('assessments', row.assessment_id),
  };
}

export function gradeSchoolPrisma(tables: Record<string, Row[]>) {
  let next = 0;
  const flat = (where: Row = {}): Row => {
    const out: Row = {};
    for (const [key, value] of Object.entries(where)) {
      // A compound unique selector names its columns inside one key.
      if (key.includes('_id_')) Object.assign(out, value as Row);
      else out[key] = value;
    }
    return out;
  };
  const model = (name: string) => {
    const rows = () => (tables[name] ??= []);
    const view = (row: Row) => (name === 'grades' ? joined(tables, row) : row);
    const pick = (args: { where?: Row; take?: number; skip?: number } = {}) =>
      rows()
        .map((row) => ({ row, seen: view(row) }))
        .filter(({ seen }) => matches(seen, flat(args.where)))
        .slice(args.skip ?? 0, (args.skip ?? 0) + (args.take ?? rows().length));
    const insert = (data: Row) => {
      next += 1;
      const row: Row = {
        id: `90000000-0000-4000-8000-${String(next).padStart(12, '0')}`,
        deleted_at: null,
        verified_at: null,
        verified_by: null,
        withdrawn_at: null,
        organization_id: null,
        created_at: new Date(),
        updated_at: new Date(),
        ...data,
      };
      rows().push(row);
      return row;
    };
    return {
      findMany: (args?: Row) =>
        Promise.resolve(pick(args).map(({ seen }) => ({ ...seen }))),
      findFirst: (args?: Row) => Promise.resolve(pick(args)[0]?.seen ?? null),
      findUnique: (args?: Row) => Promise.resolve(pick(args)[0]?.seen ?? null),
      count: (args?: Row) => Promise.resolve(pick(args).length),
      create: ({ data }: { data: Row }) => Promise.resolve(view(insert(data))),
      update: ({ where, data }: { where: Row; data: Row }) => {
        const hit = pick({ where })[0];
        Object.assign(hit.row, data);
        return Promise.resolve(view(hit.row));
      },
      updateMany: ({ where, data }: { where: Row; data: Row }) => {
        const hits = pick({ where });
        hits.forEach(({ row }) => Object.assign(row, data));
        return Promise.resolve({ count: hits.length });
      },
      upsert: (args: { where: Row; create: Row; update: Row }) => {
        const hit = pick({ where: args.where })[0];
        if (!hit) return Promise.resolve(view(insert(args.create)));
        Object.assign(hit.row, args.update);
        return Promise.resolve(view(hit.row));
      },
    };
  };
  const models: Record<string, unknown> = {
    // Two raw reads: the assessment row lock before a grade write, and the
    // request snapshot's session probe.
    $queryRaw: (query: { sql?: string; strings?: string[] }) =>
      Promise.resolve(
        String(query?.sql ?? query?.strings?.join(' ')).includes(
          'FROM assessments',
        )
          ? tables.assessments.map((row) => ({
              id: row.id,
              status: null,
              max_marks: row.max_marks,
              max_marks_exact: String(row.max_marks),
            }))
          : [{ not_after: null }],
      ),
  };
  const client: Record<string, unknown> = new Proxy(models, {
    get: (target, key: string) => {
      if (key === 'then') return undefined;
      if (key === '$transaction')
        return (work: unknown) =>
          typeof work === 'function'
            ? (work as (tx: unknown) => unknown)(client)
            : Promise.all(work as Promise<unknown>[]);
      return target[key] ?? model(key);
    },
    has: () => true,
  });
  return client;
}
