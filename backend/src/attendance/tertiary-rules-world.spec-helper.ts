import { randomUUID } from 'node:crypto';
import {
  ValidationPipe,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { approverOperation } from '../approver-grants/approver-families';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { idempotencyKeyStore } from '../common/testing/idempotency-key-store.spec-helper';
import {
  buildProgressionPolicyWorld,
  policySnapshotFor,
  sessionGuard,
  type PolicyPerson,
} from '../learner-membership/testing/progression-policy-world';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryAttendanceDecisionsModule } from './tertiary-attendance-decisions.module';

/** The real routes and guards over an empty school. Not a spec itself. */
export const BASE = '/tertiary/attendance-rules';
type Row = Record<string, unknown>;

const matches = (row: Row, where: Row = {}): boolean =>
  Object.entries(where).every(([key, want]) => {
    if (want === undefined) return true;
    if (key === 'AND')
      return (want as Row[]).every((part) => matches(row, part));
    if (key === 'OR') return (want as Row[]).some((part) => matches(row, part));
    const value = row[key] ?? null;
    if (want === null || typeof want !== 'object' || want instanceof Date)
      return value === want;
    const ops = want as Row;
    if ('not' in ops) return value !== ops.not;
    if ('in' in ops) return (ops.in as unknown[]).includes(value);
    if ('gt' in ops)
      return value !== null && (value as Date) > (ops.gt as Date);
    if ('lte' in ops)
      return value !== null && (value as Date) <= (ops.lte as Date);
    return value !== null && matches(value as Row, ops);
  });

function table(rows: Row[]) {
  const find = (args: {
    where?: Row;
    orderBy?: Row | Row[];
    take?: number;
    cursor?: { id: string };
    skip?: number;
  }) => {
    const order = [args.orderBy ?? []].flat() as Record<string, string>[];
    let out = rows
      .filter((row) => matches(row, args.where))
      .sort((a, b) => {
        for (const clause of order) {
          const [key, way] = Object.entries(clause)[0];
          const [x, y] = [a[key], b[key]] as [string, string];
          if (x !== y) return (x < y ? -1 : 1) * (way === 'desc' ? -1 : 1);
        }
        return 0;
      });
    if (args.cursor)
      out = out.slice(
        out.findIndex((r) => r.id === args.cursor!.id) + (args.skip ?? 0),
      );
    return out.slice(0, args.take);
  };
  let clock = 0;
  return {
    findMany: (args: Parameters<typeof find>[0] = {}) =>
      Promise.resolve(find(args).map((row) => ({ ...row }))),
    findFirst: (args: Parameters<typeof find>[0] = {}) => {
      const row = find(args)[0];
      return Promise.resolve(row ? { ...row } : null);
    },
    count: (args: Parameters<typeof find>[0] = {}) =>
      Promise.resolve(find(args).length),
    create: ({ data }: { data: Row }) => {
      const row: Row = {
        id: randomUUID(),
        created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, ++clock)),
        scope_ref: null,
        approved_by: null,
        effective_from: null,
        effective_to: null,
        ...data,
      };
      rows.push(row);
      return Promise.resolve({ ...row });
    },
    updateMany: ({ where, data }: { where: Row; data: Row }) => {
      const hits = rows.filter((row) => matches(row, where));
      hits.forEach((row) => Object.assign(row, data));
      return Promise.resolve({ count: hits.length });
    },
    groupBy: ({ where }: { where: Row }) => {
      const heads = new Map<unknown, number>();
      for (const row of rows.filter((r) => matches(r, where)))
        heads.set(
          row.scope_ref,
          Math.max(heads.get(row.scope_ref) ?? 0, row.version_no as number),
        );
      return Promise.resolve(
        [...heads].map(([scope_ref, version_no]) => ({
          scope_ref,
          _max: { version_no },
        })),
      );
    },
  };
}

export async function ruleWorld() {
  const p = buildProgressionPolicyWorld({ grantOnly: true });
  const { prisma, ids } = p.world;
  const programme = randomUUID();
  const siblingProgramme = randomUUID();
  const learner = randomUUID();
  const cohort = randomUUID();
  const data: Record<string, Row[]> = {
    tertiary_attendance_policy_rules: [],
    academic_programs: [
      [programme, ids.school, 'Nursing'],
      [siblingProgramme, ids.sibling, 'Pharmacy'],
    ].map(([id, school, name]) => ({
      id,
      name,
      code: name,
      tenant_id: ids.tenant,
      academic_departments: {
        tenant_id: ids.tenant,
        faculties: { tenant_id: ids.tenant, organization_id: school },
      },
    })),
    audit_logs: [],
    engagement_indicators: [],
    tertiary_attendance_capability_grants: [],
    attendance_eligibility_decisions: [],
    attendance_sessions: [],
    students: [
      {
        id: learner,
        tenant_id: ids.tenant,
        organization_id: ids.school,
        deleted_at: null,
      },
    ],
  };
  const person = () => p.person();
  const approverGrant = (who: PolicyPerson, school = who.schoolId!) =>
    p.grantRow(who, school, {
      operations: [approverOperation('tertiary_attendance_rule')],
    });
  const named = (who = person()) => {
    approverGrant(who);
    return who;
  };
  const drafter = named();
  const publisher = named();
  const plain = person();
  const other = p.person(p.otherTenant, p.otherTenantSchool);
  approverGrant(other);
  const sibling = p.person(ids.tenant, ids.sibling);
  approverGrant(sibling);
  const people = new Map<string, PolicyPerson>([
    ['drafter', drafter],
    ['publisher', publisher],
    ['none', plain],
    ['label', p.labelOnly()],
    ['sibling', sibling],
    ['other', other],
    ['support', { ...publisher, impersonatedBy: drafter.id }],
    ['nostepup', { ...publisher, proofUntil: null }],
    ['evaluator', drafter],
  ]);

  /** What the database answers for the session's second factor. */
  const factor = { live: true };
  /** Runs once, on the next lock: a change that commits during the wait. */
  const wait: { during: (() => void) | null } = { during: null };
  let marks: Row[] = [];
  const clockRead = prisma.$queryRaw as (query?: unknown) => Promise<unknown>;
  Object.assign(prisma, {
    ...Object.fromEntries(
      Object.entries(data).map(([name, rows]) => [name, table(rows)]),
    ),
    idempotency_keys: idempotencyKeyStore(),
    $queryRaw: (query?: unknown) => {
      const text = (query as { text?: string } | undefined)?.text ?? '';
      if (text.includes('auth_mfa_elevations'))
        return Promise.resolve(
          factor.live
            ? [
                {
                  factor_id: 'factor-1',
                  elevated_at: new Date(),
                  principal_epoch: 1,
                },
              ]
            : [],
        );
      if (text.includes('attendance_commit_marks'))
        return Promise.resolve(marks);
      return clockRead(query);
    },
    $executeRaw: () => {
      const run = wait.during;
      wait.during = null;
      run?.();
      return Promise.resolve(0);
    },
  });
  const profiles = prisma.profiles as object;
  const withFindUnique = {
    ...profiles,
    findUnique: ({ where }: { where: { id: string } }) =>
      Promise.resolve(
        prisma.rows('profiles').find((row) => row.id === where.id) ?? null,
      ),
  };
  Object.defineProperty(prisma, 'profiles', {
    configurable: true,
    get: () => withFindUnique,
  });

  const verified = sessionGuard(people, Date.now() + 600_000);
  const guard: CanActivate = {
    canActivate(context: ExecutionContext) {
      const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
      if (req.headers['x-test-person'] !== 'evaluator')
        return verified.canActivate(context);
      // The eligibility route (existing) is also role gated.
      req.user = { sub: drafter.id, tenant_id: drafter.tenantId };
      attachSnapshot(req, {
        ...policySnapshotFor(drafter),
        roleRows: [{ role: 'registrar', organization_id: ids.school }],
      });
      return true;
    },
  };
  const moduleRef = await Test.createTestingModule({
    imports: [TertiaryAttendanceDecisionsModule],
    providers: [
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue(guard)
    .compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  await app.init();
  const http = request(app.getHttpServer() as Parameters<typeof request>[0]);
  const get = (who: string, path: string, query: Row = {}) =>
    http
      .get(path)
      .set('x-test-person', who)
      .query({ organization_id: ids.school, ...query });
  const post = (who: string, path: string, body: Row, key?: string) => {
    const call = http.post(path).set('x-test-person', who);
    if (key) void call.set('Idempotency-Key', key);
    return call.send(body);
  };
  const programmeBody = (patch: Row = {}) => ({
    intent_id: randomUUID(),
    organization_id: ids.school,
    programme_id: programme,
    requires_attendance: true,
    counted_statuses: ['present', 'late'],
    minimum_share_percent: 75,
    excused_treatment: 'LEFT_OUT',
    ...patch,
  });
  const engagementBody = (patch: Row = {}) => ({
    intent_id: randomUUID(),
    organization_id: ids.school,
    purpose: 'Course support planning',
    interpretation: 'A prompt for a conversation, never a verdict',
    minimum_cohort: 5,
    purpose_withdrawn: false,
    bias_evidence_valid: true,
    ...patch,
  });
  const publishBody = (versionNo: number, patch: Row = {}) => ({
    intent_id: randomUUID(),
    organization_id: ids.school,
    version_no: versionNo,
    reason: 'Reviewed by the second approver',
    ...patch,
  });
  return {
    app,
    ids,
    data,
    people,
    factor,
    wait,
    programme,
    siblingProgramme,
    learner,
    cohort,
    drafter,
    publisher,
    get,
    post,
    http,
    programmeBody,
    engagementBody,
    publishBody,
    setMarks: (rows: Row[]) => (marks = rows),
    endNomination: (who: PolicyPerson) => {
      const grant = prisma
        .rows('access_grants')
        .find(
          (row) =>
            row.principal_id === who.id &&
            (row.operations as string[]).includes(
              approverOperation('tertiary_attendance_rule'),
            ),
        )!;
      grant.status = 'REVOKED';
    },
  };
}
export type RuleWorld = Awaited<ReturnType<typeof ruleWorld>>;
