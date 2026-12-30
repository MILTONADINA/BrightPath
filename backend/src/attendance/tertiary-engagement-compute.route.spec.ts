/**
 * J149 through the route: the real feature 86 module with its controller,
 * guards, JWT strategy and service, over a database double. The caller signs in
 * with a signed token; nothing but the database is replaced.
 *
 * NOT an admitting case: the role row, the capability grant and the model are
 * seeded, and no grant-only person passes the role guard today. The chain and
 * the refusal are in tertiary-lifecycle-chain.route.spec.ts.
 *
 * The grant, rule and indicator reads are judged by the WHERE the code sends.
 * Raw SQL is not run: each statement gets a fixed answer, and the attendance
 * aggregates' text is proved by tertiary-engagement-compute.service.spec.ts.
 */
import type { INestApplication } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import { sign } from 'jsonwebtoken';
import request = require('supertest');
import { configureApp } from '../app-setup';
import { SupabaseStrategy } from '../auth/supabase.strategy';
import { matches, type Row } from '../common/testing/in-memory-where';
import {
  SECURITY_SCHOOL as SCHOOL,
  SECURITY_TENANT as TENANT,
  SECURITY_USER as USER,
  securityRoutePrisma,
} from '../common/testing/security-route-principal.spec-helper';
import { TertiaryMemoryDb } from '../common/testing/tertiary-memory-prisma';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryAttendanceDecisionsModule } from './tertiary-attendance-decisions.module';

const MODEL_RULE = '55555555-5555-4555-8555-555555555555';
const OFFERING = '44444444-4444-4444-8444-444444444444';
const INTENT = '77777777-7777-4777-8777-777777777777';
const SECRET = 'route-spec-only-signing-secret-not-a-credential';
const PROVIDER = 'http://127.0.0.1:54321';
const PATH = '/api/v1/tertiary/analytics/engagement/computations';

/** `matches` plus the date comparisons the grant and rule windows send. */
function holds(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND') return (cond as Row[]).every((c) => holds(row, c));
    if (key === 'OR') return (cond as Row[]).some((c) => holds(row, c));
    const { gt, lte } = (cond ?? {}) as { gt?: Date; lte?: Date };
    const value = row[key] as Date | null;
    if (gt) return value !== null && value > gt;
    if (lte) return value !== null && value <= lte;
    return matches(row, { [key]: cond });
  });
}

/** Sign-in rows as the security fixtures store them, plus the feature tables. */
function database() {
  const stored = new TertiaryMemoryDb();
  const signIn = securityRoutePrisma();
  signIn.user_roles.findMany.mockResolvedValue([
    { role: 'registrar', tenant_id: TENANT, organization_id: SCHOOL },
  ]);
  const found = (table: string) => ({
    ...stored.delegate(table),
    findFirst: ({ where }: { where: Row }) =>
      Promise.resolve(
        stored.rows(table).find((row) => holds(row, where)) ?? null,
      ),
  });
  // The school lock and the course answer only the caller's tenant and school.
  const raw = (query: Prisma.Sql): unknown[] | null => {
    const scoped =
      query.values.includes(TENANT) && query.values.includes(SCHOOL);
    if (query.sql.includes('clock_timestamp() AS now'))
      return [{ now: new Date() }];
    if (query.sql.includes('FROM public.schools'))
      return scoped ? [{ organization_id: SCHOOL }] : [];
    if (query.sql.includes('FROM public.course_offerings'))
      return scoped && query.values.includes(OFFERING)
        ? [{ id: OFFERING }]
        : [];
    if (query.sql.includes('AS by_state'))
      return [
        { by_state: 'absent', marks: 9, learners: 8 },
        { by_state: 'present', marks: 20, learners: 8 },
      ];
    if (query.sql.includes('AS learners'))
      return [{ learners: 8, sessions: 3, missing: 0, recorded: 29 }];
    if (query.sql.includes('FOR SHARE')) return [];
    if (query.sql.includes('bool_or')) return [{ current: true }];
    return null; // Not the feature's statement: a sign-in read.
  };
  const prisma = {
    ...signIn,
    user_sessions: {
      ...signIn.user_sessions,
      updateMany: () => Promise.resolve({ count: 1 }),
    },
    tenant_lifecycle_transitions: { findFirst: () => Promise.resolve(null) },
    tertiary_attendance_capability_grants: found(
      'tertiary_attendance_capability_grants',
    ),
    tertiary_attendance_policy_rules: found('tertiary_attendance_policy_rules'),
    engagement_indicators: found('engagement_indicators'),
    audit_logs: stored.delegate('audit_logs'),
    $executeRaw: () => Promise.resolve(0),
    $queryRaw: (query: Prisma.Sql | TemplateStringsArray) => {
      const answer = 'sql' in query ? raw(query) : null;
      return answer ? Promise.resolve(answer) : signIn.$queryRaw();
    },
    $transaction: (run: (tx: unknown) => unknown) =>
      Promise.resolve(run(prisma)),
  };
  return { stored, prisma };
}

describe('SL-ENGAGE engagement computation route', () => {
  const saved = { ...process.env };
  const { stored, prisma } = database();
  let app: INestApplication;

  beforeAll(async () => {
    Object.assign(process.env, {
      NODE_ENV: 'test',
      SUPABASE_URL: PROVIDER,
      SUPABASE_JWT_SECRET: SECRET,
      AUTH_JWKS_VALIDATION: 'dual',
    });
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    const module = await Test.createTestingModule({
      imports: [
        PassportModule,
        PrismaModule,
        TertiaryAttendanceDecisionsModule,
      ],
      providers: [SupabaseStrategy],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = module.createNestApplication({ logger: false });
    configureApp(app, { skipCors: true });
    await app.init();
  }, 60_000);

  afterAll(async () => {
    await app.close();
    process.env = saved;
  });

  it('J149 not an admitting case: a seeded role label and grant compute one audited indicator', async () => {
    const token = sign(
      { sub: USER, role: 'authenticated', session_id: INTENT },
      SECRET,
      {
        algorithm: 'HS256',
        audience: 'authenticated',
        issuer: `${PROVIDER}/auth/v1`,
        expiresIn: 300,
      },
    );
    const compute = () =>
      request(app.getHttpServer())
        .post(PATH)
        .set('Authorization', `Bearer ${token}`)
        .send({
          intent_id: INTENT,
          model_rule_id: MODEL_RULE,
          offering_id: OFFERING,
        });
    stored.seed('tertiary_attendance_policy_rules', {
      id: MODEL_RULE,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      kind: 'ENGAGEMENT_MODEL',
      version_no: 1,
      status: 'APPROVED',
      approved_by: '99999999-9999-4999-8999-999999999999',
      effective_from: new Date('2026-01-01T00:00:00Z'),
      effective_to: null,
      rule: {
        purpose: 'learner-support',
        minimum_cohort: 8,
        purpose_withdrawn: false,
        bias_evidence_valid: true,
        interpretation: 'Recorded attendance; prompts a conversation.',
      },
    });

    // The role alone admits nobody.
    const refused = await compute();
    expect(refused.status).toBe(403);
    expect(refused.body).toMatchObject({
      code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
    });
    expect(stored.rows('engagement_indicators')).toEqual([]);

    stored.seed('tertiary_attendance_capability_grants', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      user_id: USER,
      capability: 'tertiary.analytics.engagement.read',
      revoked_at: null,
      expires_at: new Date(Date.now() + 3_600_000),
    });
    const response = await compute();

    expect(response.status).toBe(201);
    const [indicator, ...others] = stored.rows('engagement_indicators');
    expect(others).toEqual([]);
    expect(response.body).toEqual({
      availability: 'AVAILABLE',
      indicator_id: indicator.id,
      reason: null,
    });
    expect(indicator).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      model_rule_id: MODEL_RULE,
      cohort_key: OFFERING,
      cohort_size: 8,
      source_complete: true,
      indicator: {
        measured: true,
        sessions: 3,
        recorded_marks: 29,
        by_state: { absent: 9, present: 20 },
        states_withheld: false,
      },
      computed_by: USER,
      intent_id: INTENT,
      contestation_state: 'NONE',
    });
    expect(stored.rows('audit_logs')).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        school_id: SCHOOL,
        user_id: USER,
        action: 'tertiary.engagement.compute',
        resource_id: indicator.id,
      }),
    ]);
  });
});
