/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument -- an in-memory store double */
/** Feature 31 US-31.8: the in-memory school the route and census rows run on. */
export const u = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const TENANT = u(1);
export const SCHOOL = u(2);
export const OTHER_SCHOOL = u(3);
export const TERM = u(4);
export const SECTION = u(5);
export const DRAFTER = u(10);
export const RELEASER = u(11);
export const LABEL_ONLY = u(12);
export const ELSEWHERE = u(13);
export const LEARNER = u(20);
export const ORPHAN = u(21);
export const GUARDIAN = u(30);
export const GUARDIAN_USER = u(31);
export const CAP = 'record-boundaries.report-card.release';

export type Row = Record<string, any>;

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (key === 'AND') return [want].flat().every((w: Row) => matches(row, w));
    if (key === 'OR') return (want as Row[]).some((w) => matches(row, w));
    const have = row[key];
    if (want === null || typeof want !== 'object' || want instanceof Date)
      return (have ?? null) === want;
    return Object.entries(want as Row).every(([op, v]) => {
      if (op === 'in') return (v as unknown[]).includes(have);
      if (op === 'has') return (have as unknown[]).includes(v);
      if (op === 'isEmpty') return ((have ?? []).length === 0) === v;
      if (op === 'lte') return have <= (v as Date);
      if (op === 'gt') return have > (v as string);
      return true;
    });
  });
}

function table(rows: Row[]) {
  const find = (args: Row = {}) => {
    const found = rows.filter((r) => matches(r, args.where));
    const order = [args.orderBy ?? []].flat() as Row[];
    return [...found].sort((a, b) => {
      for (const entry of order) {
        const [key, dir] = Object.entries(entry)[0];
        if (a[key] === b[key]) continue;
        return (a[key] > b[key] ? 1 : -1) * (dir === 'desc' ? -1 : 1);
      }
      return 0;
    });
  };
  return {
    findMany: (args?: Row) => Promise.resolve(find(args).slice(0, args?.take)),
    findFirst: (args?: Row) => Promise.resolve(find(args)[0] ?? null),
  };
}

export function world() {
  const past = new Date('2020-01-01T00:00:00Z');
  const grant = (principal: string, school: string, extra: Row) => ({
    id: `${principal}-${school}-${extra.role ?? 'named'}`,
    tenant_id: TENANT,
    organization_id: school,
    scope_kind: 'SCHOOL',
    principal_id: principal,
    status: 'ACTIVE',
    effective_from: past,
    effective_to: null,
    purposes: [],
    operations: [],
    delegable: false,
    mfa_condition: 'REQUIRED',
    ...extra,
  });
  const staff = (p: string, school = SCHOOL) =>
    grant(p, school, { role: 'teacher' });
  const named = (p: string, school = SCHOOL) =>
    grant(p, school, { role: null, operations: [CAP] });
  const grants = [
    ...[DRAFTER, RELEASER].flatMap((p) => [staff(p), named(p)]),
    staff(LABEL_ONLY),
    staff(ELSEWHERE, OTHER_SCHOOL),
    named(ELSEWHERE, OTHER_SCHOOL),
  ];
  const releases: Row[] = [];
  const outcomes: Row[] = [];
  const links: Row[] = [
    {
      id: u(40),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      learner_id: LEARNER,
      party_type: 'guardian',
      party_id: GUARDIAN,
      purpose: 'guardian',
      state: 'active',
      effective_from: past,
      effective_to: null,
    },
  ];
  const consents: Row[] = [
    {
      id: u(41),
      tenant_id: TENANT,
      student_id: LEARNER,
      parent_id: GUARDIAN_USER,
      consent_type: 'report_card_delivery',
      granted: true,
      created_at: 1,
    },
  ];
  const issue = (n: number, student: string) => ({
    id: u(n),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    student_id: student,
    term_id: TERM,
    class_section_id: SECTION,
    publication_state: 'PUBLISHED',
    supersedes_id: null,
  });
  const issues = [issue(50, LEARNER), issue(51, ORPHAN)];
  const student = (id: string, name: string) => ({
    id,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    first_name: name,
    last_name: 'Learner',
    admission_number: name,
    deleted_at: null,
  });
  const students = [student(LEARNER, 'Amina'), student(ORPHAN, 'Baraka')];
  const revoked = new Set<string>();
  const elevated = new Set([DRAFTER, RELEASER, LABEL_ONLY, ELSEWHERE]);
  const db: Row = {
    organizations: {
      findFirst: () => Promise.resolve({ id: SCHOOL }),
    },
    profiles: {
      findFirst: () => Promise.resolve({ status: 'active', archived_at: null }),
    },
    access_grants: table(grants),
    access_grant_revocations: {
      findMany: ({ where }: Row) =>
        Promise.resolve(
          (where.grant_id.in as string[])
            .filter((id) => revoked.has(id))
            .map((grant_id) => ({ grant_id })),
        ),
    },
    report_card_issues: {
      ...table(issues),
      groupBy: ({ where }: Row) => {
        const found = issues.filter((r) =>
          (where.organization_id.in as string[]).includes(r.organization_id),
        );
        return Promise.resolve(found.slice(0, 1));
      },
    },
    terms: table([{ id: TERM, tenant_id: TENANT, name: 'Term 1' }]),
    class_sections: table([{ id: SECTION, tenant_id: TENANT, name: '4A' }]),
    students: table(students),
    learner_relationships: table(links),
    student_guardians: table([]),
    guardians: table([
      {
        id: GUARDIAN,
        tenant_id: TENANT,
        user_id: GUARDIAN_USER,
        first_name: 'Grace',
        last_name: 'Parent',
      },
    ]),
    parental_consents: table(consents),
    report_card_releases: {
      ...table(releases),
      create: ({ data }: Row) => {
        const row = {
          id: u(60 + releases.length),
          state: 'DRAFT',
          released_at: null,
          released_by: null,
          release_intent_id: null,
          ...data,
        };
        releases.push(row);
        return Promise.resolve(row);
      },
      update: ({ where, data }: Row) => {
        const row = releases.find((r) => r.id === where.id)!;
        Object.assign(row, data);
        return Promise.resolve(row);
      },
    },
    report_card_release_outcomes: {
      ...table(outcomes),
      createMany: ({ data }: Row) => {
        outcomes.push(...(data as Row[]));
        return Promise.resolve({ count: data.length });
      },
    },
    $executeRaw: () => Promise.resolve(0),
    $queryRaw: (sql: { values: unknown[] }) =>
      Promise.resolve(
        elevated.has(sql.values[0] as string)
          ? [{ factor_id: 'f', elevated_at: new Date(), principal_epoch: 1 }]
          : [],
      ),
  };
  db.$transaction = (work: (tx: Row) => unknown) => work(db);
  return {
    db,
    grants,
    releases,
    outcomes,
    links,
    consents,
    students,
    issues,
    revoked,
    elevated,
  };
}
