/**
 * J147 and J148 through the route: the real feature 86 module with its
 * controllers, guards, JWT strategy, lifecycle services, approver adapter and
 * NamedApproverService, over a database double. The caller signs in with a
 * signed token and holds ONLY access_grants rows (no user_roles row): a school
 * role grant and a STORED approver nomination. Nothing but the database is
 * replaced.
 *
 * The nomination, membership, grant and rule reads are judged by the WHERE the
 * code sends. Raw SQL is not run: each statement gets a fixed or stored answer.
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

const GRANTEE = '66666666-6666-4666-8666-666666666666';
const INTENT = '77777777-7777-4777-8777-777777777777';
const SECRET = 'route-spec-only-signing-secret-not-a-credential';
const PROVIDER = 'http://127.0.0.1:54321';
const BASE = '/api/v1/tertiary/attendance';

/** `matches` plus the list and window comparisons these reads send. */
function holds(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND') return (cond as Row[]).every((c) => holds(row, c));
    if (key === 'OR') return (cond as Row[]).some((c) => holds(row, c));
    if (key === 'NOT') return !holds(row, cond as Row);
    const { is } = (cond ?? {}) as { is?: Row };
    if (is !== undefined) return !!row[key] && holds(row[key] as Row, is);
    const { equals, gt, lte } = (cond ?? {}) as {
      equals?: unknown;
      gt?: Date;
      lte?: Date;
    };
    const value = (row[key] ?? null) as Date | null;
    if (equals !== undefined)
      return JSON.stringify(value) === JSON.stringify(equals);
    if (gt !== undefined) return value !== null && value > gt;
    if (lte !== undefined) return value !== null && value <= lte;
    return matches(row, { [key]: cond });
  });
}

/** Sign-in rows as the security fixtures store them, plus the stored tables. */
function database() {
  const stored = new TertiaryMemoryDb();
  const signIn = securityRoutePrisma();
  const rows = (table: string, where: Row) =>
    stored.rows(table).filter((row) => holds(row, where));
  const found = (table: string) => ({
    ...stored.delegate(table),
    findFirst: ({ where }: { where: Row }) =>
      Promise.resolve(rows(table, where)[0] ?? null),
    findMany: ({ where }: { where: Row }) =>
      Promise.resolve(rows(table, where)),
    count: ({ where }: { where: Row }) =>
      Promise.resolve(rows(table, where).length),
  });
  // An unset nullable column reads back as null, as the database answers it.
  const nullable = (table: string, columns: string[]) => {
    const base = found(table);
    const unset = Object.fromEntries(columns.map((column) => [column, null]));
    return {
      ...base,
      create: ({ data }: { data: Row }) =>
        base.create({ data: { ...unset, ...data } }),
    };
  };
  const raw = (query: Prisma.Sql): unknown[] | null => {
    if (query.sql.includes('AS epoch_ms'))
      return [{ epoch_ms: Date.now(), isolation: 'read committed' }];
    if (query.sql.includes('clock_timestamp() AS now'))
      return [{ now: new Date() }];
    if (query.sql.includes('FROM public.schools'))
      return query.values.includes(TENANT) && query.values.includes(SCHOOL)
        ? [{ organization_id: SCHOOL }]
        : [];
    if (query.sql.includes('SELECT 1 AS present FROM public.user_roles')) {
      const [tenant_id, organization_id, user_id] = query.values;
      return rows('user_roles', { tenant_id, organization_id, user_id });
    }
    return null; // Not the feature's statement: a sign-in read.
  };
  const prisma = {
    ...signIn,
    profiles: { ...found('profiles'), findUnique: signIn.profiles.findUnique },
    user_roles: found('user_roles'),
    organizations: found('organizations'),
    access_grants: found('access_grants'),
    access_grant_revocations: found('access_grant_revocations'),
    access_duty_conflicts: found('access_duty_conflicts'),
    user_sessions: {
      ...signIn.user_sessions,
      updateMany: () => Promise.resolve({ count: 1 }),
    },
    tenant_lifecycle_transitions: { findFirst: () => Promise.resolve(null) },
    tertiary_attendance_capability_grants: nullable(
      'tertiary_attendance_capability_grants',
      ['revoked_at', 'revoked_by'],
    ),
    tertiary_attendance_policy_rules: nullable(
      'tertiary_attendance_policy_rules',
      ['approved_by', 'effective_from', 'effective_to'],
    ),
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

describe('SL-GRANT and SL-RULE routes over the real wiring', () => {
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

  beforeEach(() => {
    stored.tables.clear();
    stored.seed('organizations', {
      id: SCHOOL,
      tenant_id: TENANT,
      type: 'school',
      is_active: true,
      archived_at: null,
      parent_organization_id: null,
      schools: { tenant_id: TENANT, is_active: true },
    });
    for (const id of [USER, GRANTEE])
      stored.seed('profiles', { id, tenant_id: TENANT, status: 'active' });
  });

  /** A person's only membership: a current SCHOOL role grant. */
  const appoint = (person = USER, role = 'school_administrator') =>
    stored.seed('access_grants', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      scope_kind: 'SCHOOL',
      role,
      principal_id: person,
      operations: ['BP-GRANT-ISSUE-001'],
      delegable: false,
      mfa_condition: 'NONE',
      status: 'ACTIVE',
      effective_from: new Date(Date.now() - 60_000),
      effective_to: null,
    });

  /** The stored record the school's nomination writes for the caller. */
  const nominate = (operation: string) =>
    stored.seed('access_grants', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      scope_kind: 'SCHOOL',
      role: null,
      principal_id: USER,
      operations: [operation],
      delegable: false,
      mfa_condition: 'NONE',
      status: 'ACTIVE',
      effective_from: new Date(Date.now() - 60_000),
      effective_to: null,
    });

  const post = (path: string, body: object) => {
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
    return request(app.getHttpServer())
      .post(`${BASE}/${path}`)
      .set('Authorization', `Bearer ${token}`)
      .send(body);
  };

  it('J147 a stored nomination admits its holder, who grants another person one capability', async () => {
    const expiresAt = new Date(Date.now() + 3_600_000).toISOString();
    const grant = () =>
      post('capability-grants', {
        intent_id: INTENT,
        user_id: GRANTEE,
        capability: 'tertiary.analytics.engagement.read',
        expires_at: expiresAt,
        reason: 'Appointed to review engagement',
      });

    // A nomination without membership admits nobody.
    nominate('school.named_approver.tertiary_attendance_capability_grant');
    expect((await grant()).status).toBe(403);
    stored.tables.delete('access_grants');

    // The role grant alone admits nobody.
    appoint();
    const refused = await grant();
    expect(refused.status).toBe(409);
    expect(refused.body).toMatchObject({ code: 'TERTIARY.POLICY.MISSING' });
    expect(stored.rows('tertiary_attendance_capability_grants')).toEqual([]);

    nominate('school.named_approver.tertiary_attendance_capability_grant');
    // A grantee with neither a role grant nor a role row is not a member.
    const outsider = await grant();
    expect(outsider.status).toBe(404);
    expect(outsider.body).toMatchObject({
      code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
    });
    expect(stored.rows('tertiary_attendance_capability_grants')).toEqual([]);

    // The grantee, too, is a member through a role grant alone.
    appoint(GRANTEE, 'teacher');
    const response = await grant();

    expect(response.status).toBe(201);
    const [row, ...others] = stored.rows(
      'tertiary_attendance_capability_grants',
    );
    expect(others).toEqual([]);
    expect(row).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      user_id: GRANTEE,
      capability: 'tertiary.analytics.engagement.read',
      granted_by: USER,
      reason: 'Appointed to review engagement',
      intent_id: INTENT,
    });
    expect(response.body).toEqual({
      id: row.id,
      user_id: GRANTEE,
      capability: 'tertiary.analytics.engagement.read',
      granted_by: USER,
      granted_at: (row.granted_at as Date).toISOString(),
      expires_at: expiresAt,
      revoked_at: null,
      revoked_by: null,
    });
    expect(stored.rows('audit_logs')).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        school_id: SCHOOL,
        user_id: USER,
        action: 'tertiary.capability.grant',
        resource_id: row.id,
      }),
    ]);
  });

  it('J148 a stored nomination admits its holder, who records a numbered rule draft', async () => {
    const rule = { minimum_evidence_items: 1, max_validity_days: 30 };
    const draft = () =>
      post('policy-rules', { intent_id: INTENT, kind: 'EXCEPTION', rule });

    // A nomination without membership admits nobody.
    nominate('school.named_approver.tertiary_attendance_rule');
    expect((await draft()).status).toBe(403);
    stored.tables.delete('access_grants');

    // The role grant alone admits nobody.
    appoint();
    const refused = await draft();
    expect(refused.status).toBe(409);
    expect(refused.body).toMatchObject({ code: 'TERTIARY.POLICY.MISSING' });
    expect(stored.rows('tertiary_attendance_policy_rules')).toEqual([]);

    nominate('school.named_approver.tertiary_attendance_rule');
    const response = await draft();

    expect(response.status).toBe(201);
    const [row, ...others] = stored.rows('tertiary_attendance_policy_rules');
    expect(others).toEqual([]);
    expect(row).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      kind: 'EXCEPTION',
      scope_ref: null,
      version_no: 1,
      status: 'DRAFT',
      rule,
      drafted_by: USER,
      draft_intent_id: INTENT,
    });
    expect(response.body).toEqual({
      id: row.id,
      kind: 'EXCEPTION',
      scope_ref: null,
      version_no: 1,
      status: 'DRAFT',
      rule,
      drafted_by: USER,
      approved_by: null,
      effective_from: null,
      effective_to: null,
    });
    expect(stored.rows('audit_logs')).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        school_id: SCHOOL,
        user_id: USER,
        action: 'tertiary.policy_rule.draft',
        resource_id: row.id,
      }),
    ]);
  });
});
