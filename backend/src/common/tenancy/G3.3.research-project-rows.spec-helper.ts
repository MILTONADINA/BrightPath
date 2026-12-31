/**
 * INV-TENANCY-099: the research screen routes that a role list or a recorded
 * relationship admits (feature 77), each over HTTP through the university
 * module's own guards and services. Every admitted caller here is a ROLE-LABEL
 * case: the double seeds user_roles rows. Nothing here shows admission by a
 * stored grant.
 */
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  PROJECT,
  SIBLING_PROJECT,
  campus,
  table,
  universityOver,
  type Campus,
} from '../../auth/role-grants/testing/authority-source.school-nomination.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  FOREIGN,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../approver-grants/approver-grants.spec-helper';
import { requireGuard, type Prover } from './G3.3.row-kit.spec-helper';

const STAFF = '70000000-0000-4000-8000-000000000009';
const REVIEW = '80000000-0000-4000-8000-000000000001';
const DEFENCE = '80000000-0000-4000-8000-000000000002';

type Who = 'me' | 'noRole' | 'foreignTenant' | 'afterRemoval';
type Row = Record<string, unknown>;

interface Case {
  role: string;
  path: (project: string) => string;
  body?: () => object;
  /** Rows this route reads or writes, at the school of the target project. */
  seed: (at: Campus, school: string, project: string) => void;
  /** What a refusal leaves unchanged, and what a success changes. */
  state?: string;
  /** Without the recorded relationship (role kept). */
  unrelated?: string;
  success: string;
}

const tables = (at: Campus) =>
  at.db as unknown as Record<string, ReturnType<typeof table>>;

const scope = (school: string) => ({
  tenant_id: TENANT,
  organization_id: school,
});

const current = {
  valid_from: new Date('2020-01-01T00:00:00Z'),
  valid_to: null,
};

/** The caller's staff record at SCHOOL: where their relationships hang. */
function ownStaff(at: Campus): void {
  at.research.staff.rows.push({
    ...scope(SCHOOL),
    id: STAFF,
    user_id: PERSON,
    deleted_at: null,
  });
}

function versions(at: Campus, school: string, project: string): void {
  at.research.research_proposal_versions.rows.splice(0, 1, {
    ...scope(school),
    id: randomUUID(),
    project_id: project,
    version: 1,
    content_digest: 'digest',
    transition: 'approved',
    provenance: 'recorded',
    recorded_at: new Date(),
  });
}

/** The project reads with the caller's staff record as its supervisor. */
function supervisedByCaller(at: Campus): void {
  const projects = tables(at).research_projects;
  const read = projects.findFirst as unknown as (q: unknown) => Promise<object>;
  Object.assign(projects, {
    findFirst: async (query: unknown) => {
      const row = await read(query);
      return row && { ...row, supervisor_id: STAFF };
    },
  });
}

const CASES: Record<string, Case> = {
  'GET /api/v1/university/research/:id/proposal-versions': {
    role: 'lecturer',
    path: (p) => `/university/research/${p}/proposal-versions`,
    seed: versions,
    success: '200',
  },
  'GET /api/v1/university/research/:id/proposal-versions/:version': {
    role: 'lecturer',
    path: (p) => `/university/research/${p}/proposal-versions/1`,
    seed: versions,
    success: '200',
  },
  'POST /api/v1/university/research/:id/reviews': {
    role: 'lecturer',
    path: (p) => `/university/research/${p}/reviews`,
    body: () => ({
      intent_id: randomUUID(),
      examined_version: 1,
      decision: 'approve',
    }),
    state: 'research_proposal_reviews',
    seed: (at, school, project) => {
      ownStaff(at);
      tables(at).research_panel_members.rows.push({
        ...scope(school),
        ...current,
        id: randomUUID(),
        project_id: project,
        staff_id: STAFF,
      });
    },
    unrelated: 'research_panel_members',
    success: '201',
  },
  'GET /api/v1/university/research/:id/reviews/:reviewId/feedback': {
    role: 'registrar',
    path: (p) =>
      `/university/research/${p}/reviews/${REVIEW}/feedback?audience=registrar_scope`,
    seed: (at, school, project) => {
      tables(at).research_proposal_reviews.rows.push({
        ...scope(school),
        id: REVIEW,
        project_id: project,
        examined_version: 1,
        decision: 'approve',
        appeal_state: 'none',
        feedback_audiences: ['registrar_scope'],
        reasons: ['sound'],
        created_at: new Date(),
      });
    },
    success: '200',
  },
  'POST /api/v1/university/research/:id/progress': {
    role: 'lecturer',
    path: (p) => `/university/research/${p}/progress`,
    body: () => ({ intent_id: randomUUID(), summary: 'Met and reviewed' }),
    state: 'research_progress_records',
    seed: (at, school) => {
      ownStaff(at);
      supervisedByCaller(at);
      tables(at).research_progress_rules.rows.push({
        ...scope(school),
        id: randomUUID(),
        programme_id: 'programme',
        version: 1,
        frequency_days: 30,
        minimum_audience: ['student_self', 'supervisor_assigned'],
      });
    },
    success: '201',
  },
  'GET /api/v1/university/research/:id/deadline-state': {
    role: 'registrar',
    path: (p) => `/university/research/${p}/deadline-state`,
    seed: (at, school, project) => {
      at.research.research_calendar_intervals.rows.push({
        ...scope(school),
        id: randomUUID(),
        project_id: project,
        kind: 'deadline',
        end_day: new Date('2026-03-02T00:00:00Z'),
        timezone_rule_version: '2025b',
      });
      tables(at).research_school_time_policies.rows.push({
        ...scope(school),
        id: randomUUID(),
        timezone: 'Africa/Nairobi',
        timezone_rule_version: '2025b',
      });
    },
    success: '200',
  },
  'POST /api/v1/university/research/:id/decisions': {
    role: 'lecturer',
    path: (p) => `/university/research/${p}/decisions`,
    body: () => ({
      intent_id: randomUUID(),
      defence_record_id: DEFENCE,
      label: 'pass',
      reasons: ['The defence met the standard'],
    }),
    state: 'research_examination_decisions',
    seed: (at, school, project) => {
      ownStaff(at);
      at.research.examiner_appointments.rows.splice(0, 1, {
        ...scope(school),
        id: randomUUID(),
        project_id: project,
        examiner_id: STAFF,
        external: false,
      });
      at.research.research_defence_records.rows.push({
        ...scope(school),
        id: DEFENCE,
        project_id: project,
        attendance: 'attended',
        vocabulary_version: 'v1',
      });
      at.research.decision_vocabularies.rows.splice(0, 1, {
        ...scope(school),
        ...current,
        programme_id: 'programme',
        version: 'v1',
        labels: ['pass'],
      });
    },
    unrelated: 'examiner_appointments',
    success: '201',
  },
};

/** The campus with the stores these routes add to the capability routes'. */
function world(row: Case, school: string, project: string): Campus {
  const at = campus();
  Object.assign(at.db, {
    research_panel_members: table(),
    research_proposal_reviews: table([], { created_at: new Date() }),
    research_progress_rules: table(),
    research_progress_records: table(),
    research_school_time_policies: table(),
    research_examination_decisions: table(),
    $queryRaw: () => Promise.resolve([]),
  });
  at.db.user_roles.rows.forEach((held) => {
    held.role = row.role;
  });
  row.seed(at, school, project);
  return at;
}

interface Attempt {
  who?: Who;
  target?: 'sibling';
  unrelated?: boolean;
}

async function decide(row: Case, attempt: Attempt = {}): Promise<string> {
  const who = attempt.who ?? 'me';
  const sibling = attempt.target === 'sibling';
  const school = sibling ? SIBLING : SCHOOL;
  const project = sibling ? SIBLING_PROJECT : PROJECT;
  const at = world(row, school, project);
  if (attempt.unrelated && row.unrelated)
    tables(at)[row.unrelated].rows.splice(0);
  const held: Row[] = at.db.user_roles.rows;
  if (who === 'noRole' || who === 'afterRemoval')
    held.splice(0, held.length, ...held.filter((r) => r.user_id !== PERSON));
  let tenant = TENANT;
  if (who === 'foreignTenant') {
    tenant = FOREIGN;
    const profiles = at.db.profiles.rows;
    profiles.splice(
      profiles.findIndex((r) => r.id === PERSON),
      1,
      { id: PERSON, tenant_id: FOREIGN, status: 'active' },
    );
    held.push({
      user_id: PERSON,
      tenant_id: FOREIGN,
      organization_id: SCHOOL,
      role: row.role,
    });
  }
  const rows = () =>
    row.state ? JSON.stringify(tables(at)[row.state].rows) : '';
  const before = rows();
  const app = await universityOver(at, PERSON, tenant);
  try {
    const server = app.getHttpServer() as Parameters<typeof request>[0];
    const path = row.path(project);
    const response = row.body
      ? await request(server).post(path).send(row.body())
      : await request(server).get(path);
    return `${response.status} changed=${rows() !== before}`;
  } finally {
    await app.close();
  }
}

/** The tertiary family fence closes these in a release runtime (FR-003). */
async function behindFamilyFence<T>(run: () => Promise<T>): Promise<T> {
  const env = process.env.NODE_ENV;
  process.env.NODE_ENV = 'test';
  try {
    return await run();
  } finally {
    process.env.NODE_ENV = env;
  }
}

export const proveResearchProjectScope: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const row = CASES[route.binding];
  if (!row) throw new Error(`${route.binding}: no research project case`);
  const actual = await behindFamilyFence(async () => ({
    positive: await decide(row),
    noRole: await decide(row, { who: 'noRole' }),
    siblingSchool: await decide(row, { target: 'sibling' }),
    foreignTenant: await decide(row, { who: 'foreignTenant' }),
    ...(row.unrelated
      ? { noRelationship: await decide(row, { unrelated: true }) }
      : {}),
  }));
  return {
    actual,
    expected: {
      positive: `${row.success} changed=${row.body !== undefined}`,
      noRole: '403 changed=false',
      siblingSchool: '404 changed=false',
      foreignTenant: '404 changed=false',
      ...(row.unrelated ? { noRelationship: '403 changed=false' } : {}),
    },
  };
};

/**
 * The caller's assigned projects: a list, so a caller with no relationship in
 * reach reads an empty page, never another school's row.
 */
export const proveResearchAssigned: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  const read = async (school: string, tenant = TENANT): Promise<string> => {
    const at = campus();
    ownStaff(at);
    Object.assign(at.research.staff, { findMany: at.research.staff.findMany });
    at.research.supervisor_assignments.rows.push({
      ...scope(school),
      ...current,
      project_id: PROJECT,
      supervisor_id: STAFF,
      role: 'supervisor',
    });
    Object.assign(tables(at).research_projects, {
      findMany: () =>
        Promise.resolve([
          {
            id: PROJECT,
            title: 'Project',
            status: 'active',
            proposal_version: 1,
            proposal_date: null,
            submission_date: null,
            student_program_enrollments: { program_id: 'programme' },
          },
        ]),
    });
    if (tenant === FOREIGN) {
      const profiles = at.db.profiles.rows;
      profiles.splice(
        profiles.findIndex((r) => r.id === PERSON),
        1,
        { id: PERSON, tenant_id: FOREIGN, status: 'active' },
      );
    }
    const app = await universityOver(at, PERSON, tenant);
    try {
      const server = app.getHttpServer() as Parameters<typeof request>[0];
      const response = await request(server).get(
        '/university/research/supervision/assigned',
      );
      const body = response.body as { items?: unknown[] };
      return `${response.status} items=${body.items?.length ?? 'none'}`;
    } finally {
      await app.close();
    }
  };
  const actual = await behindFamilyFence(async () => ({
    positive: await read(SCHOOL),
    siblingSchool: await read(SIBLING),
    foreignTenant: await read(SCHOOL, FOREIGN),
  }));
  return {
    actual,
    expected: {
      positive: '200 items=1',
      siblingSchool: '200 items=0',
      // No school role in the other tenant: refused before the list is read.
      foreignTenant: '403 items=none',
    },
  };
};
