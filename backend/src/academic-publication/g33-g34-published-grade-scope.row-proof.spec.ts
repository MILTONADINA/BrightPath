import type {
  CanActivate,
  ExecutionContext,
  INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicPublicationReadsController } from './academic-publication-reads.controller';
import {
  allowAssignment,
  ASSESSMENT,
  driveLifecycle,
  FakeAcademicDb,
  SCHOOL,
  seedSchool,
  TEACHER,
  TENANT,
} from './academic-publication.spec-helper';
import { GradePublishedReadService } from './grade-published-read.service';
import { GradeReviewQueueService } from './grade-review-queue.service';

/**
 * Preflight G3.3 and G3.4, one operation each: the published-grades read
 * (`GET academic-publication/grades/published`). Real controller, actor
 * admission, role-grant resolution and read service over the in-memory
 * academic store, which applies the Prisma `where` the backend sends
 * (service_role bypasses RLS, so that `where` is the isolation). Only the
 * session guard is replaced.
 *
 * Not proven here: every other enabled operation, a census of all service-role
 * queries, review of the non-tenant query classes, or any RLS denial.
 */

const SIBLING_SCHOOL = '22222222-2222-4222-8222-222222222229';
const OTHER_TENANT = '11111111-1111-4111-8111-111111111119';
const HEAD = '77777777-7777-4777-8777-777777777781';
const SIBLING_HEAD = '77777777-7777-4777-8777-777777777782';
const NO_GRANT = '77777777-7777-4777-8777-777777777783';
const BURSAR = '77777777-7777-4777-8777-777777777784';

const signedIn: CanActivate = {
  canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<{
      headers: Record<string, string>;
      user?: { sub: string; tenant_id: string };
    }>();
    req.user = {
      sub: req.headers['x-test-principal'],
      tenant_id: req.headers['x-test-tenant'] ?? TENANT,
    };
    return true;
  },
};

interface Query {
  model: string;
  where: Record<string, unknown>;
}

/** Records every model query the route sends, then answers from the store. */
function recording(db: FakeAcademicDb, queries: Query[]): object {
  return new Proxy(db, {
    get(store, model: string) {
      const table: unknown = Reflect.get(store, model);
      if (!table || typeof table !== 'object' || !('findMany' in table))
        return table;
      return new Proxy(table, {
        get(target, method: string) {
          const run: unknown = Reflect.get(target, method);
          if (typeof run !== 'function') return run;
          return (args: { where?: Record<string, unknown> }) => {
            queries.push({ model, where: args?.where ?? {} });
            return run(args) as unknown;
          };
        },
      });
    },
  });
}

function grant(principalId: string, role: string, school: string) {
  return {
    id: randomUUID(),
    tenant_id: TENANT,
    organization_id: school,
    scope_kind: 'SCHOOL',
    principal_id: principalId,
    role,
    status: 'ACTIVE',
    effective_from: new Date('2020-01-01T00:00:00Z'),
    effective_to: null,
  };
}

async function boot() {
  const db = new FakeAcademicDb();
  seedSchool(db);
  allowAssignment();
  db.tables.organizations = [SCHOOL, SIBLING_SCHOOL].map((id) => ({
    id,
    tenant_id: TENANT,
    type: 'school',
    is_active: true,
    archived_at: null,
  }));
  db.tables.profiles = [TEACHER, HEAD, SIBLING_HEAD, NO_GRANT, BURSAR].map(
    (id) => ({
      id,
      tenant_id: TENANT,
      organization_id: id === SIBLING_HEAD ? SIBLING_SCHOOL : SCHOOL,
      school_id: null,
    }),
  );
  db.tables.access_grants = [
    grant(HEAD, 'school_administrator', SCHOOL),
    grant(SIBLING_HEAD, 'school_administrator', SIBLING_SCHOOL),
    grant(BURSAR, 'accountant', SCHOOL),
  ];
  db.tables.access_grant_revocations = [];
  await driveLifecycle(db, 'PUBLISHED');

  const queries: Query[] = [];
  const module = await Test.createTestingModule({
    controllers: [AcademicPublicationReadsController],
    providers: [
      GradePublishedReadService,
      { provide: GradeReviewQueueService, useValue: {} },
      { provide: PrismaService, useValue: recording(db, queries) },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(signedIn)
    .compile();
  const app: INestApplication = module.createNestApplication({
    logger: false,
  });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  const read = (
    principalId: string,
    tenantId = TENANT,
    extra: Record<string, string> = {},
  ) =>
    request(app.getHttpServer())
      .get('/academic-publication/grades/published')
      .query({ assessment_id: ASSESSMENT, ...extra })
      .set('x-test-principal', principalId)
      .set('x-test-tenant', tenantId);
  return { db, app, queries, read };
}

describe('published grades read scope', () => {
  afterEach(() => jest.restoreAllMocks());

  it('G3.3 BP-GRADE-PUBLISH-001 the published grades route admits a current grant holder at its own school, refuses no grant, a role without the capability, a sibling school grant and another tenant, and refuses the next request after the grant is revoked', async () => {
    const { db, app, read } = await boot();
    try {
      const admitted = await read(HEAD);
      expect(admitted.status).toBe(200);
      expect((admitted.body as { items: unknown[] }).items).toHaveLength(2);

      expect((await read(NO_GRANT)).status).toBe(403);
      expect((await read(BURSAR)).status).toBe(403);
      // A grant at school B never reaches school A's assessment.
      expect((await read(SIBLING_HEAD)).status).toBe(404);
      expect((await read(HEAD, OTHER_TENANT)).status).toBe(403);

      db.tables.access_grant_revocations.push({
        id: randomUUID(),
        tenant_id: TENANT,
        grant_id: db.rows('access_grants')[0].id,
      });
      const after = await read(HEAD);
      expect(after.status).toBe(403);
      expect(JSON.stringify(after.body)).not.toContain('learner_id');
    } finally {
      await app.close();
    }
  });

  it('G3.4 BP-GRADE-PUBLISH-001 every grade and assessment query of the published grades route carries the session tenant and the granted school, and the only queries without both are the grant, organization and own-profile lookups', async () => {
    const { app, queries, read } = await boot();
    try {
      expect((await read(HEAD)).status).toBe(200);
      const identity = [
        'access_grants',
        'access_grant_revocations',
        'organizations',
        'profiles',
      ];
      const scoped = queries.filter((q) => !identity.includes(q.model));
      expect(scoped.map((q) => q.model).sort()).toEqual(
        expect.arrayContaining(['grade_current_projections', 'grade_versions']),
      );
      for (const { model, where } of scoped) {
        expect({
          model,
          tenant_id: where.tenant_id,
          organization_id: where.organization_id,
        }).toEqual({ model, tenant_id: TENANT, organization_id: SCHOOL });
      }
      // The identity lookups: tenant-predicated, except the actor's own row,
      // which is read by the session subject to derive the tenant.
      for (const { model, where } of queries) {
        if (!identity.includes(model)) continue;
        if (model === 'profiles') expect(where).toEqual({ id: HEAD });
        else expect(where.tenant_id).toBe(TENANT);
      }
      // A client naming another school changes no query and no answer.
      const before = queries.length;
      const forged = await read(HEAD, TENANT, {
        organization_id: SIBLING_SCHOOL,
      });
      expect(forged.status).toBe(400);
      expect(queries).toHaveLength(before);
    } finally {
      await app.close();
    }
  });
});
