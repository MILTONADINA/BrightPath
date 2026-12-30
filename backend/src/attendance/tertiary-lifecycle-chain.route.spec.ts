/**
 * Feature 85 route proofs RP-1 to RP-6 (J147, J148, J149): the real modules,
 * controllers, guards and services over a database double. Only sign-in is
 * stubbed (SupabaseGuard supplies the session); RolesGuard and every service
 * check run. Approver nominations, the grantee's staff grant, the engagement
 * model and the capability grant are all written through product routes.
 *
 * Role labels are seeded for the callers in RP-1 to RP-3: these routes admit
 * no one without one, so those cases are NOT grant-only admitting cases (RP-4).
 * The administrator's issuing grant comes from the approver-grants `world`
 * fixture (an operator issues it), and the drafter's and publisher's school
 * membership for their nomination rests on the seeded label.
 * Raw SQL is not run: each statement gets a fixed answer.
 */
import { randomUUID } from 'node:crypto';
import {
  Logger,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import request from 'supertest';
import { configureApp } from '../app-setup';
import { ApproverGrantsHttpModule } from '../approver-grants/approver-grants-http.module';
import { world } from '../approver-grants/approver-grants.spec-helper';
import { RoleGrantsModule } from '../auth/role-grants/role-grants.module';
import { SupabaseGuard } from '../auth/supabase.guard';
import { matches, type Row } from '../common/testing/in-memory-where';
import { securityRoutePrisma } from '../common/testing/security-route-principal.spec-helper';
import { TertiaryMemoryDb } from '../common/testing/tertiary-memory-prisma';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryAttendanceDecisionsModule } from './tertiary-attendance-decisions.module';

// The ids of the approver-grants world.
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const ADMIN = '30000000-0000-4000-8000-000000000001';
const DRAFTER = '30000000-0000-4000-8000-000000000002';
const PUBLISHER = '30000000-0000-4000-8000-000000000003';
const GRANTEE = '30000000-0000-4000-8000-000000000004';
const GRANT_ONLY = '30000000-0000-4000-8000-000000000005';
const LABEL_ONLY = '30000000-0000-4000-8000-000000000006';
const OFFERING = '44444444-4444-4444-8444-444444444444';
const CAPABILITY = 'tertiary.analytics.engagement.read';
const BASE = '/api/v1';

const inHours = (hours: number) =>
  new Date(Date.now() + hours * 3_600_000).toISOString();

/** `matches` plus the date comparisons the grant and rule windows send. */
function holds(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND') return (cond as Row[]).every((c) => holds(row, c));
    if (key === 'OR') return (cond as Row[]).some((c) => holds(row, c));
    const { gt, lte } = (cond ?? {}) as { gt?: Date; lte?: Date };
    const value = (row[key] ?? null) as Date | null;
    if (gt instanceof Date) return value !== null && value > gt;
    if (lte instanceof Date) return value !== null && value <= lte;
    return matches(row, { [key]: cond ?? null });
  });
}

function database() {
  const w = world();
  const stored = new TertiaryMemoryDb();
  const signIn = securityRoutePrisma();
  const people = [ADMIN, DRAFTER, PUBLISHER, GRANTEE, GRANT_ONLY, LABEL_ONLY];
  w.db.profiles.rows.splice(
    0,
    Infinity,
    ...people.map((id) => ({ id, tenant_id: TENANT, status: 'active' })),
  );
  // Labels, only for those this spec says hold one. ADMIN and GRANT_ONLY none.
  w.db.user_roles.rows.splice(
    0,
    Infinity,
    ...[DRAFTER, PUBLISHER, GRANTEE, LABEL_ONLY].map((user_id) => ({
      id: randomUUID(),
      role: 'registrar',
      user_id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
    })),
  );
  const table = (name: string) => ({
    ...stored.delegate(name),
    findFirst: async (args: { where: Row; orderBy?: object }) => {
      const rows = await stored
        .delegate(name)
        .findMany({ orderBy: args.orderBy });
      const found = rows.find((row) => holds(row, args.where));
      return found ? { ...found } : null;
    },
  });
  const raw = (query: Prisma.Sql | TemplateStringsArray): unknown[] => {
    if (!('sql' in query)) return [];
    const { sql, values } = query;
    const scoped = values.includes(TENANT) && values.includes(SCHOOL);
    if (sql.includes('AS epoch_ms'))
      return [{ epoch_ms: Date.now(), isolation: 'read committed' }];
    if (sql.includes('clock_timestamp() AS now')) return [{ now: new Date() }];
    if (sql.includes('FROM public.user_roles'))
      return w.db.user_roles.rows.filter((row) =>
        [row.tenant_id, row.organization_id, row.user_id].every((v) =>
          values.includes(v),
        ),
      );
    if (sql.includes('FROM public.schools'))
      return scoped ? [{ organization_id: SCHOOL }] : [];
    if (sql.includes('FROM public.course_offerings'))
      return scoped && values.includes(OFFERING) ? [{ id: OFFERING }] : [];
    if (sql.includes('AS by_state'))
      return [{ by_state: 'present', marks: 20, learners: 8 }];
    if (sql.includes('AS learners'))
      return [{ learners: 8, sessions: 3, missing: 0, recorded: 20 }];
    if (sql.includes('bool_or')) return [{ current: true }];
    if (sql.includes('factor'))
      return [
        {
          factor_id: null,
          elevated_at: null,
          principal_epoch: null,
          has_verified_factor: false,
        },
      ];
    return [];
  };
  const prisma: Record<string, unknown> = {
    ...signIn,
    ...w.db,
    profiles: {
      ...w.db.profiles,
      findUnique: ({ where }: { where: { id: string } }) =>
        Promise.resolve({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          status: 'active',
          updated_at: new Date(0),
          must_change_password: false,
          id: where.id,
        }),
    },
    organizations: {
      ...w.db.organizations,
      findUnique: w.db.organizations.findFirst,
    },
    public_users: {
      findFirst: () =>
        Promise.resolve({
          status: 'active',
          deleted_at: null,
          tenant_id: TENANT,
        }),
    },
    user_sessions: {
      ...signIn.user_sessions,
      updateMany: () => Promise.resolve({ count: 1 }),
    },
    session_reauth_proofs: {
      findFirst: () =>
        Promise.resolve({
          authenticated_at: new Date(),
          method: 'password',
        }),
    },
    tenant_lifecycle_transitions: { findFirst: () => Promise.resolve(null) },
    tertiary_attendance_capability_grants: table(
      'tertiary_attendance_capability_grants',
    ),
    tertiary_attendance_policy_rules: table('tertiary_attendance_policy_rules'),
    engagement_indicators: table('engagement_indicators'),
    $executeRaw: () => Promise.resolve(1),
    $queryRaw: (query: Prisma.Sql | TemplateStringsArray) =>
      Promise.resolve(raw(query)),
  };
  prisma.$transaction = (run: (tx: unknown) => unknown) =>
    Promise.resolve(run(prisma));
  return { w, stored, prisma };
}

describe('SL-RULE, SL-GRANT and SL-ENGAGE through the routes', () => {
  const { w, stored, prisma } = database();
  let app: INestApplication;

  const as = (
    user: string,
    method: 'post' | 'get',
    path: string,
    body?: object,
  ) => {
    const call = request(app.getHttpServer())
      [method](`${BASE}${path}`)
      .set('x-test-user', user)
      .set('Idempotency-Key', randomUUID());
    return body ? call.send(body) : call;
  };

  const staffGrant = (principal: string) =>
    as(ADMIN, 'post', '/access/role-grants', {
      intent_id: randomUUID(),
      principal_id: principal,
      role: 'teacher',
      organization_id: SCHOOL,
    }).expect(201);

  const nominate = (person: string, family: string) =>
    as(ADMIN, 'post', `/access/schools/${SCHOOL}/approvers`, {
      intent_id: randomUUID(),
      family,
      person_id: person,
      effective_to: inHours(12),
      reason: 'Appointed by the school board',
    }).expect(201);

  const grant = (user: string) =>
    as(DRAFTER, 'post', '/tertiary/attendance/capability-grants', {
      intent_id: randomUUID(),
      user_id: user,
      capability: CAPABILITY,
      expires_at: inHours(6),
      reason: 'Course leader this term',
    });

  const compute = (user: string, modelId: string) =>
    as(user, 'post', '/tertiary/analytics/engagement/computations', {
      intent_id: randomUUID(),
      model_rule_id: modelId,
      offering_id: OFFERING,
    });

  let modelId = '';

  beforeAll(async () => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const module = await Test.createTestingModule({
      imports: [
        PrismaModule,
        RoleGrantsModule,
        ApproverGrantsHttpModule,
        TertiaryAttendanceDecisionsModule,
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<{
            headers: Record<string, string>;
            user?: object;
          }>();
          req.user = {
            sub: req.headers['x-test-user'],
            tenant_id: TENANT,
            sessionId: '77777777-7777-4777-8777-777777777777',
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    configureApp(app, { skipCors: true });
    await app.init();
    await staffGrant(GRANTEE);
    await staffGrant(GRANT_ONLY);
    await nominate(DRAFTER, 'tertiary_attendance_rule');
    await nominate(PUBLISHER, 'tertiary_attendance_rule');
    await nominate(DRAFTER, 'tertiary_attendance_capability_grant');
  }, 60_000);

  afterAll(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  it('J148 a named drafter and a second named publisher put one engagement model in force; label holders, not the admitting case (RP-1)', async () => {
    const drafted = await as(
      DRAFTER,
      'post',
      '/tertiary/attendance/policy-rules',
      {
        intent_id: randomUUID(),
        kind: 'ENGAGEMENT_MODEL',
        rule: {
          purpose: 'learner-support',
          minimum_cohort: 8,
          purpose_withdrawn: false,
          bias_evidence_valid: true,
          interpretation: 'Recorded attendance; prompts a conversation.',
        },
      },
    );
    expect(drafted.body).toMatchObject({ status: 'DRAFT' });
    modelId = String(drafted.body.id);

    const published = await as(
      PUBLISHER,
      'post',
      `/tertiary/attendance/policy-rules/${modelId}/publication`,
      { intent_id: randomUUID(), reason: 'Approved by the academic board' },
    );

    expect(published.status).toBe(201);
    expect(published.body).toMatchObject({
      status: 'APPROVED',
      drafted_by: DRAFTER,
      approved_by: PUBLISHER,
    });
  });

  it('J147 a named person grants one capability to another person of the school; label holders, not the admitting case (RP-2)', async () => {
    const response = await grant(GRANTEE);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      user_id: GRANTEE,
      capability: CAPABILITY,
      granted_by: DRAFTER,
    });
    expect(stored.rows('tertiary_attendance_capability_grants')).toHaveLength(
      1,
    );
  });

  it('J149 the grantee computes an indicator from the published model and the grant; label holder, not the admitting case (RP-3)', async () => {
    // A label alone does not compute: the route-written grant is what admits.
    const ungranted = await compute(PUBLISHER, modelId);
    expect(ungranted.body).toMatchObject({
      code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
    });
    const response = await compute(GRANTEE, modelId);

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({ availability: 'AVAILABLE' });
    expect(stored.rows('engagement_indicators')).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        model_rule_id: modelId,
        computed_by: GRANTEE,
      }),
    ]);
  });

  // Records today's behaviour, not the contract: invert it when the route
  // declares the staff admission.
  it('J149 does not admit a person who holds stored grants and no role label (RP-4)', async () => {
    expect(
      w.db.user_roles.rows.filter((row) => row.user_id === GRANT_ONLY),
    ).toEqual([]);
    expect(
      w.db.access_grants.rows.filter((row) => row.principal_id === GRANT_ONLY),
    ).toHaveLength(1);

    const response = await compute(GRANT_ONLY, modelId);

    expect(response.status).toBe(403);
    expect(response.body.message).toBe('No roles assigned to this user');
  });

  // Expected to fail until the staff admission rebind of the grantee check
  // (tertiary-grant-lifecycle.service.ts). Jest reports it once it passes.
  it.failing(
    'SL-GRANT a grantee with stored grants and no role label can be granted (RP-5)',
    async () => {
      expect((await grant(GRANT_ONLY)).status).toBe(201);
    },
  );

  it.failing(
    'SL-GRANT a grantee with only a role label and no stored grant is refused (RP-6)',
    async () => {
      expect((await grant(LABEL_ONLY)).status).toBe(404);
    },
  );
});
