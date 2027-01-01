/**
 * Feature 30 FR-070 / FR-071 test world: the stored grants of the approver
 * double, the research tables beside them, and the university module over
 * both. Only the database and authentication are replaced.
 */
import type { ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { ApproverGrantsService } from '../../../approver-grants/approver-grants.service';
import {
  ADMIN,
  END,
  FOREIGN,
  NOW,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  actor,
  input,
  world,
} from '../../../approver-grants/approver-grants.spec-helper';
import { auditFactsTableFake } from '../../../audit/integrity/testing/audit-facts.spec-helper';
import { PrismaService } from '../../../prisma/prisma.service';
import { UniversityModule } from '../../../university/university.module';
import { academicProgramme } from '../../../university/academic-programme.spec-helper';
import { SupabaseGuard } from '../../supabase.guard';

export const PROJECT = '40000000-0000-4000-8000-000000000001';
export const SIBLING_PROJECT = '40000000-0000-4000-8000-000000000002';
export const APPROVAL = '50000000-0000-4000-8000-000000000001';
export const APPOINTMENT = '50000000-0000-4000-8000-000000000002';
export const INTERVAL = '50000000-0000-4000-8000-000000000003';
export const DATA_GRANT = '50000000-0000-4000-8000-000000000004';
export const RESEARCHER = '60000000-0000-4000-8000-000000000001';
export const SUPERVISOR = '70000000-0000-4000-8000-000000000001';
export const EXAMINER = '70000000-0000-4000-8000-000000000002';
export const ETHICS = 'university.research_ethics_approval';

type Row = Record<string, unknown>;

const same = (value: unknown, wanted: unknown) =>
  value instanceof Date && wanted instanceof Date
    ? value.getTime() === wanted.getTime()
    : value === wanted;

/** Evaluates the filters the research reads send; any other operator fails. */
const holds = (value: unknown, condition: unknown): boolean => {
  if (
    condition === null ||
    typeof condition !== 'object' ||
    condition instanceof Date
  )
    return same(value ?? null, condition);
  return Object.entries(condition).every(([operator, bound]) => {
    if (operator === 'in') return (bound as unknown[]).includes(value);
    if (operator === 'notIn') return !(bound as unknown[]).includes(value);
    if (operator === 'gt' && typeof bound === 'string')
      return String(value) > bound;
    if (operator === 'not') return !same(value ?? null, bound);
    if (operator === 'gt') return (value as Date) > (bound as Date);
    if (operator === 'lte') return (value as Date) <= (bound as Date);
    if (operator === 'not') return value !== bound;
    throw new Error(`unmodelled operator ${operator}`);
  });
};

const matches = (row: Row, where: Row = {}): boolean =>
  Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return (condition as Row[]).every((part) => matches(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    return holds(row[key], condition);
  });

type Query = {
  where?: Row;
  orderBy?: Record<string, 'asc' | 'desc'>;
  distinct?: string[];
  take?: number;
};

/** orderBy, distinct and take, as the screen reads send them. */
function shaped(rows: Row[], { orderBy, distinct, take }: Query = {}) {
  const [key, direction] = Object.entries(orderBy ?? {})[0] ?? [];
  const sign = direction === 'desc' ? -1 : 1;
  const sorted = key
    ? [...rows].sort(
        (a, b) => sign * String(a[key]).localeCompare(String(b[key])),
      )
    : rows;
  const seen = new Set<unknown>();
  const unique = distinct
    ? sorted.filter((row) => {
        const value = row[distinct[0]];
        const first = !seen.has(value);
        seen.add(value);
        return first;
      })
    : sorted;
  return take === undefined ? unique : unique.slice(0, take);
}

export function table(rows: Row[] = [], defaults: Row = {}) {
  const found = ({ where }: Query = {}) =>
    rows.filter((row) => matches(row, where));
  const first = (query?: Query) => Promise.resolve(found(query)[0] ?? null);
  return {
    rows,
    findMany: (query?: Query) => Promise.resolve(shaped(found(query), query)),
    findFirst: first,
    findUnique: first,
    findFirstOrThrow: first,
    count: (query?: Query) => Promise.resolve(found(query).length),
    create: ({ data }: { data: Row }) => {
      const row = {
        id: randomUUID(),
        created_at: new Date(),
        ...defaults,
        ...data,
      };
      rows.push(row);
      return Promise.resolve(row);
    },
    updateMany: ({ where, data }: { where: Row; data: Row }) => {
      const hit = found({ where });
      hit.forEach((row) => Object.assign(row, data));
      return Promise.resolve({ count: hit.length });
    },
  };
}

const PAST = new Date('2020-01-01T00:00:00Z');
const current = { valid_from: PAST, valid_to: null };

/** The rows each capability route needs to answer with a populated outcome. */
function researchTables() {
  const scope = { tenant_id: TENANT, organization_id: SCHOOL };
  const programme = { ...scope, programme_id: 'programme', ...current };
  const staff = (id: string, user_id: string) => ({
    ...scope,
    id,
    user_id,
    deleted_at: null,
  });
  // A gate reads only the row whose publication is in force in the ledger.
  const published = (family: string) => ({
    ...programme,
    id: `publication-${family}`,
    family,
    revision: 1,
    transition: 'publish',
  });
  return {
    research_policy_events: table([
      published('supervision_rules'),
      published('examiner_rules'),
      published('decision_vocabularies'),
    ]),
    students: table([
      { id: 'student-row', tenant_id: TENANT, profile_id: RESEARCHER },
    ]),
    staff: table([staff(SUPERVISOR, OTHER), staff(EXAMINER, ADMIN)]),
    research_proposal_versions: table([
      { ...scope, project_id: PROJECT, version: 1, transition: 'approved' },
    ]),
    research_capability_grants: table(),
    research_governance_decisions: table(),
    research_ethics_approvals: table([], {
      state: 'active',
      state_changed_at: null,
      state_intent_id: null,
      state_intent_digest: null,
    }),
    supervision_rules: table([
      {
        ...programme,
        id: 'publication-supervision_rules',
        version: 1,
        qualifications: [],
        capacity: 3,
        requires_proposal_review: true,
        co_supervisor_allowed: true,
      },
    ]),
    staff_research_qualifications: table(),
    supervisor_conflict_declarations: table(),
    supervisor_assignments: table(),
    research_results: table(),
    capstone_rules: table(),
    examiner_rules: table([
      {
        ...programme,
        id: 'publication-examiner_rules',
        version: 1,
        external_examiner_required: false,
        viva_required: false,
      },
    ]),
    examiner_appointments: table([
      {
        ...scope,
        id: APPOINTMENT,
        rule_version: 1,
        project_id: PROJECT,
        examiner_id: EXAMINER,
        external: false,
      },
    ]),
    research_review_receipts: table(),
    research_calendar_intervals: table([
      {
        ...scope,
        id: INTERVAL,
        project_id: PROJECT,
        kind: 'defence',
        starts_at: new Date('2026-03-02T08:00:00Z'),
        ends_at: new Date('2026-03-02T09:00:00Z'),
        timezone: 'Africa/Nairobi',
        timezone_rule_version: '2025b',
      },
    ]),
    decision_vocabularies: table([
      { ...programme, id: 'publication-decision_vocabularies', version: 'v1' },
    ]),
    research_defence_records: table(),
    research_data_grants: table([], { active: true, revoked_at: null }),
  };
}

/** What the request snapshot reads about the caller and their tenant. */
function principalTables() {
  const tenant = (id: string) => ({
    id,
    status: 'active',
    is_active: true,
    subscription_status: 'active',
  });
  return {
    tenants: table([tenant(TENANT), tenant(FOREIGN)]),
    tenant_security_settings: table(),
    public_users: table(),
    user_sessions: table(),
    user_mfa: table(),
  };
}

type ProjectWhere = {
  id: string;
  tenant_id: string;
  student_program_enrollments: {
    is: { programs: { is: { organization_id?: { in: string[] } } } };
  };
};

/** One project in each school of the first tenant. */
const schoolOf = new Map([
  [PROJECT, SCHOOL],
  [SIBLING_PROJECT, SIBLING],
]);
const projects = {
  findMany: ({
    where,
  }: {
    where: {
      id?: { in?: string[]; gt?: string };
      tenant_id: string;
      student_program_enrollments: {
        is: { programs: { is: { organization_id: string } } };
      };
    };
  }) =>
    Promise.resolve(
      (where.id?.in ?? [...schoolOf.keys()])
        .filter(
          (id) =>
            where.tenant_id === TENANT &&
            schoolOf.get(id) ===
              where.student_program_enrollments.is.programs.is.organization_id,
        )
        .sort()
        .map((id) => ({
          id,
          proposal_version: 1,
          title: id === PROJECT ? 'Soil study' : 'Water study',
          status: 'active',
          supervisor_id: SUPERVISOR,
          student_program_enrollments: { student_id: 'student-row' },
        })),
    ),
  findFirst: ({ where }: { where: ProjectWhere }) => {
    const school = schoolOf.get(where.id);
    const scope =
      where.student_program_enrollments.is.programs.is.organization_id?.in;
    if (
      !school ||
      where.tenant_id !== TENANT ||
      (scope && !scope.includes(school))
    )
      return Promise.resolve(null);
    return Promise.resolve({
      id: where.id,
      supervisor_id: null,
      academic_program_id: 'programme',
      academic_programs: academicProgramme('programme', TENANT, school),
      proposal_version: 1,
      student_program_enrollments: {
        student_id: 'student-row',
        program_id: 'legacy',
        programs: { organization_id: school },
      },
    });
  },
};

export function campus() {
  const stored = world();
  const research = researchTables();
  const raw = stored.db.$queryRaw;
  /** This session's live second factor (feature 77 FR-038); tests drop it. */
  const factor = { live: true };
  const elevation = {
    factor_id: 'factor-1',
    elevated_at: NOW,
    principal_epoch: 1,
    has_verified_factor: true,
  };
  Object.assign(stored.db, {
    $queryRaw: (sql: Parameters<typeof raw>[0], ...args: string[]) => {
      const text = (sql as { sql?: string } | undefined)?.sql;
      if (text?.includes('auth_mfa_elevations'))
        return Promise.resolve(factor.live ? [elevation] : []);
      if (
        Array.isArray(sql) &&
        sql.join('').includes('FOR UPDATE OF s,r,e,p,a,d,f')
      ) {
        return Promise.resolve(
          args.join() === [TENANT, SCHOOL, SUPERVISOR, PROJECT].join()
            ? [
                {
                  proposal_version: 1,
                  academic_program_id: 'programme',
                  student_id: 'student-row',
                },
              ]
            : [],
        );
      }
      return raw(sql);
    },
    // The service itself, not a transaction of a caller.
    $connect: jest.fn(),
    ...auditFactsTableFake(),
    ...research,
    ...principalTables(),
    research_projects: projects,
  });
  Object.assign(stored.db.profiles, {
    findUnique: stored.db.profiles.findFirst,
  });
  stored.db.user_roles.rows.forEach((row) => {
    row.role = 'registrar';
  });
  const open = () => {
    research.research_ethics_approvals.rows.push({
      id: APPROVAL,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      project_id: PROJECT,
      scope: ['human_participants'],
      site_ids: [],
      ...current,
      state: 'active',
      state_changed_at: null,
      state_intent_id: null,
      state_intent_digest: null,
    });
  };
  return {
    ...stored,
    factor,
    research,
    approvals: research.research_ethics_approvals.rows,
    open,
  };
}

export type Campus = ReturnType<typeof campus>;

/** The administrator of a school names a person through the real writer. */
export const name = (
  at: Campus,
  personId: string,
  family = ETHICS,
  organizationId = SCHOOL,
) =>
  new ApproverGrantsService(at.prisma).issue(
    actor(),
    input({ personId, family, organizationId }),
  );

/** The person joins the sibling school, whose administrator ADMIN also is. */
export function alsoInSibling(at: Campus, personId: string) {
  at.seed({ organization_id: SIBLING });
  at.db.user_roles.rows.push({
    id: randomUUID(),
    user_id: personId,
    tenant_id: TENANT,
    organization_id: SIBLING,
    role: 'registrar',
  });
}

/** The person's role rows end: the row is removed, as the store does. */
export function leaveSchool(at: Campus, personId: string) {
  const rows = at.db.user_roles.rows;
  rows.splice(
    rows.findIndex((row) => row.user_id === personId),
    1,
  );
}

/** Ways a school member does not hold the ethics capability at SCHOOL. */
export const WITHOUT_IT: [string, (at: Campus) => Promise<unknown>][] = [
  ['nobody named', () => Promise.resolve()],
  ['another member named', (at) => name(at, OTHER)],
  [
    'named for the publisher family',
    (at) => name(at, PERSON, 'university.research_ethics'),
  ],
  [
    'named for another holder family',
    (at) => name(at, PERSON, 'university.research_supervisor_assignment'),
  ],
  [
    'named at a sibling school only',
    (at) => {
      alsoInSibling(at, PERSON);
      return name(at, PERSON, ETHICS, SIBLING);
    },
  ],
  [
    'a withdrawn nomination',
    async (at) => {
      const grant = await name(at, PERSON);
      await new ApproverGrantsService(at.prisma).revoke(actor(ADMIN), {
        organizationId: SCHOOL,
        family: ETHICS,
        grantId: grant.id,
        intentId: randomUUID(),
        reason: 'Appointment ended',
      });
    },
  ],
  [
    'a nominee who left the school',
    async (at) => {
      await name(at, PERSON);
      leaveSchool(at, PERSON);
    },
  ],
];

export const approvalBody = () => ({
  intent_id: randomUUID(),
  scope: ['human_participants'],
  valid_from: NOW.toISOString(),
  valid_to: END.toISOString(),
});

export async function universityOver(
  at: Campus,
  caller: string,
  tenant = TENANT,
  session: { actorSub?: string } = {},
) {
  const module = await Test.createTestingModule({ imports: [UniversityModule] })
    .overrideProvider(PrismaService)
    .useValue(at.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: caller,
          tenant_id: tenant,
          sessionId: 'session-1',
          ...session,
        };
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication();
  await app.init();
  return app;
}
