/**
 * Feature 77 route harness: the real controllers, RolesGuard, school-grant
 * door and named-approver check over an in-memory store. Only SupabaseGuard is
 * stubbed, to say who is signed in. Nobody holds a role-label row.
 */
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { randomUUID } from 'node:crypto';
import type { Server } from 'node:http';
import {
  type CanActivate,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { ApproverNominationsController } from '../approver-grants/approver-nominations.controller';
import { ApproverNominationsService } from '../approver-grants/approver-nominations.service';
import { ApproverGrantsService } from '../approver-grants/approver-grants.service';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { PrismaService } from '../prisma/prisma.service';
import { policySnapshotFor } from '../learner-membership/testing/progression-policy-world';
import { ExaminationPoliciesService } from './examination-policies/examination-policies.service';
import { ExaminationPolicyReadsService } from './examination-policies/policy-reads.service';
import { ResearchGovernanceListsService } from './panels/research-governance-lists.service';
import { ResearchGovernanceQueryService } from './panels/research-governance-query.service';
import { ResearchGovernanceService } from './panels/research-governance.service';
import { UniversityResearchDecisionListsController } from './university-research-decision-lists.controller';
import { UniversityResearchDecisionsController } from './university-research-decisions.controller';
import { UniversityResearchPoliciesController } from './university-research-policies.controller';

type Row = Record<string, unknown>;

const isRow = (value: unknown): value is Row =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const scalar = (value: unknown) =>
  value instanceof Date ? value.getTime() : value;

function meets(value: unknown, condition: unknown): boolean {
  if (condition === null) return value === null || value === undefined;
  if (!isRow(condition) || condition instanceof Date)
    return scalar(value) === scalar(condition);
  return Object.entries(condition).every(([operator, bound]) => {
    if (operator === 'is' && isRow(bound))
      return isRow(value) && matches(value, bound);
    if (operator === 'in' && Array.isArray(bound)) return bound.includes(value);
    if (operator === 'equals')
      return JSON.stringify(value) === JSON.stringify(bound);
    if (operator === 'not') return !meets(value, bound);
    if (operator === 'has')
      return Array.isArray(value) && value.includes(bound);
    if (operator === 'isEmpty')
      return (Array.isArray(value) && value.length === 0) === bound;
    const left = scalar(value) as number | string;
    const right = scalar(bound) as number | string;
    if (operator === 'lt') return left < right;
    if (operator === 'lte') return left <= right;
    if (operator === 'gt') return left > right;
    // A relation filter without `is`: the related record rides on the row.
    if (isRow(value)) return meets(value[operator], bound);
    throw new Error(`unmodelled operator: ${operator}`);
  });
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    const branches = Array.isArray(condition) ? (condition as Row[]) : [];
    if (key === 'OR') return branches.some((part) => matches(row, part));
    if (key === 'AND') return branches.every((part) => matches(row, part));
    if (key === 'NOT') return !matches(row, condition as Row);
    return meets(row[key], condition);
  });
}

type Args = { where?: Row; orderBy?: Row; take?: number };

function table(rows: Row[]) {
  const read = ({ where, orderBy, take }: Args = {}) => {
    const found = rows.filter((row) => matches(row, where));
    const [key, direction] = Object.entries(orderBy ?? {})[0] ?? [];
    if (key)
      found.sort((a, b) => {
        const order = String(scalar(a[key])) < String(scalar(b[key])) ? -1 : 1;
        return direction === 'desc' ? -order : order;
      });
    return found.slice(0, take ?? found.length);
  };
  return {
    findMany: (args?: Args) => Promise.resolve(read(args)),
    findFirst: (args?: Args) => Promise.resolve(read(args)[0] ?? null),
    create: ({ data }: { data: Row }) => {
      const row = {
        id: randomUUID(),
        role: null,
        created_at: new Date(),
        ...data,
      };
      rows.push(row);
      return Promise.resolve(row);
    },
  };
}

export const IDS = {
  tenant: '10000000-0000-4000-8000-000000000001',
  school: '20000000-0000-4000-8000-000000000001',
  sibling: '20000000-0000-4000-8000-000000000002',
  programme: '30000000-0000-4000-8000-000000000001',
  project: '30000000-0000-4000-8000-000000000002',
};

export async function researchGovernanceWorld() {
  let clockOffset = 0;
  const advanceClock = (offset: number) => {
    clockOffset = offset;
  };
  const data: Record<string, Row[]> = {};
  const rows = (name: string) => (data[name] ??= []);
  const models = new Map<string, ReturnType<typeof table>>();
  const store: Row = {
    session_reauth_proofs: {
      findFirst: () =>
        Promise.resolve({
          authenticated_at: new Date(),
          method: 'password',
        }),
    },
    $executeRaw: () => Promise.resolve(1),
    $queryRaw: (sql: unknown) => {
      const query = JSON.stringify(sql);
      // No published duty pairs in this school. A clock row is not a rule.
      if (/access_duty_(platform|school)_rule_publications/.test(query))
        return Promise.resolve([]);
      // The provider's proof of the second factor the snapshot below states.
      if (query.includes('mfa_factors'))
        return Promise.resolve([
          {
            factor_id: 'factor',
            elevated_at: new Date(),
            principal_epoch: 0,
            has_verified_factor: true,
          },
        ]);
      if (query.includes('academic_programs'))
        return Promise.resolve([{ id: IDS.programme }]);
      return Promise.resolve([
        { epoch_ms: Date.now() + clockOffset, isolation: 'read committed' },
      ]);
    },
  };
  const prisma: Row = new Proxy(store, {
    get: (target, name) => {
      if (typeof name !== 'string' || name in target)
        return target[name as string];
      if (name === '$transaction')
        return (work: (tx: unknown) => unknown) => work(prisma);
      // Nest probes providers for lifecycle hooks and promises.
      if (name === 'then' || name.startsWith('on') || name.startsWith('before'))
        return undefined;
      const model = models.get(name) ?? table(rows(name));
      models.set(name, model);
      return model;
    },
  });
  const seed = (name: string, row: Row) => {
    const stored = { id: randomUUID(), created_at: new Date(), ...row };
    rows(name).push(stored);
    return stored;
  };
  for (const id of [IDS.school, IDS.sibling]) {
    seed('organizations', {
      id,
      tenant_id: IDS.tenant,
      type: 'school',
      is_active: true,
      archived_at: null,
      parent_organization_id: null,
      schools: { tenant_id: IDS.tenant, is_active: true },
    });
  }
  const project = {
    id: IDS.project,
    tenant_id: IDS.tenant,
    title: 'Soil study',
    student_program_enrollments: {
      tenant_id: IDS.tenant,
      programs: { tenant_id: IDS.tenant, organization_id: IDS.school },
    },
  };
  seed('research_projects', project);

  const grant = (personId: string, patch: Row, school = IDS.school) =>
    seed('access_grants', {
      tenant_id: IDS.tenant,
      organization_id: school,
      principal_id: personId,
      scope_kind: 'SCHOOL',
      role: null,
      operations: [],
      purposes: [],
      forbidden_purposes: [],
      delegable: false,
      mfa_condition: 'NONE',
      status: 'ACTIVE',
      version: 1,
      parent_grant_id: null,
      granted_by: randomUUID(),
      effective_from: new Date('2020-01-01'),
      effective_to: null,
      intent_id: randomUUID(),
      ...patch,
    });
  const people = new Map<string, string>();
  /** A staff member of the school by a live role grant, holding `operations`. */
  const person = (
    label: string,
    operations: string[] = [],
    school = IDS.school,
  ) => {
    const id = randomUUID();
    people.set(label, id);
    seed('profiles', {
      id,
      tenant_id: IDS.tenant,
      organization_id: school,
      full_name: label,
      status: 'active',
      archived_at: null,
    });
    seed('staff', {
      tenant_id: IDS.tenant,
      organization_id: school,
      user_id: id,
      staff_number: label,
      deleted_at: null,
    });
    grant(id, { role: 'teacher' }, school);
    for (const operation of operations)
      grant(id, { operations: [operation] }, school);
    return id;
  };

  const session: CanActivate = {
    canActivate(context: ExecutionContext) {
      const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
      const label = req.headers?.['x-test-person'];
      const id = typeof label === 'string' ? people.get(label) : undefined;
      if (!id) return false;
      req.user = {
        sub: id,
        tenant_id: IDS.tenant,
        sessionId: 'session-1',
        ...(req.headers?.['x-support'] ? { actorSub: IDS.project } : {}),
      };
      const snapshot = policySnapshotFor({
        id,
        tenantId: IDS.tenant,
        schoolId: IDS.school,
      });
      // The guard reads the request snapshot, which is wider than the helper's type.
      const proven = {
        ...snapshot,
        assurance: 'aal2' as const,
        mfa: { ...snapshot.mfa, sessionProven: true },
      };
      attachSnapshot(req, proven);
      return true;
    },
  };

  const moduleRef = await Test.createTestingModule({
    controllers: [
      ApproverNominationsController,
      UniversityResearchDecisionsController,
      UniversityResearchDecisionListsController,
      UniversityResearchPoliciesController,
    ],
    providers: [
      ApproverNominationsService,
      ApproverGrantsService,
      ResearchGovernanceService,
      ResearchGovernanceQueryService,
      ResearchGovernanceListsService,
      ExaminationPoliciesService,
      ExaminationPolicyReadsService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(session)
    .compile();
  const app: INestApplication<Server> = moduleRef.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();

  const post = (as: string, path: string, body: object) =>
    request(app.getHttpServer())
      .post(`/university/governance/${path}`)
      .set('x-test-person', as)
      .send(body);
  const get = (as: string, path: string) =>
    request(app.getHttpServer())
      .get(`/university/governance/${path}`)
      .set('x-test-person', as);
  return { app, rows, seed, person, grant, post, get, advanceClock };
}
