import request from 'supertest';
import { auditFactsTableFake } from '../../audit/integrity/testing/audit-facts.spec-helper';
import { APP_INTERCEPTOR } from '@nestjs/core';
import type { INestApplication } from '@nestjs/common';
import { IdempotencyInterceptor } from '../../common/interceptors/idempotency.interceptor';
import {
  sessionAssurance,
  idempotencyKeyStore,
} from '../../common/testing/idempotency-key-store.spec-helper';
import {
  withPrincipalReads,
  grantTables,
  namedGrant,
  staffGrant,
  intent,
  TENANT,
  TEACHER,
} from '../../lms/lms-named-grant.spec-helper';

import { Test } from '@nestjs/testing';
import { ExecutionContext, ValidationPipe } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RegistrationRulesModule } from './registration-rules.module';
import { assertLoadKindsPublished } from '../university-course-draft.helper';
import { resolveTransitionWindow } from '../university-registration-late-override.helper';
import { loadRegistrationSources } from '../university-registration-sources.helper';
import { Prisma } from '@prisma/client';
const schoolId = intent(1);
const otherSchool = intent(8);
type Row = Record<string, unknown>;
const leaf = { tenant_id: TENANT, organization_id: schoolId };
describe.each(['registration_policy', 'late_transition_policy'])(
  'AC1 %s',
  (family) => {
    const path = `/tertiary/registration-rules/${family}`;
    const late = family === 'late_transition_policy';
    const capability = `tertiary.${family}.draft`;
    const terms = late
      ? {
          transitionKinds: ['drop'],
          noticeRequired: true,
          refundRequired: false,
          notation: 'W',
        }
      : { limits: [{ kind: 'credits', limit: 20 }], authority: 'Registrar' };
    let dbClient: PrismaService;
    let publications: Row[];
    let app: INestApplication;
    const person = { sub: TEACHER, sessionId: intent(3), actorSub: '' };
    let rows: Row[], grant: Row;
    let waiting: () => void;
    let proven: boolean;
    let grants: Row[];

    const audit = jest.fn();
    const session = sessionAssurance();
    const match = (where: Row, row: Row) =>
      Object.entries(where).every(
        ([k, v]) =>
          v === undefined ||
          v === row[k] ||
          (v instanceof Object &&
            'lte' in v &&
            row[k] instanceof Date &&
            v.lte instanceof Date &&
            row[k] <= v.lte),
      );
    beforeEach(async () => {
      person.sub = TEACHER;
      person.actorSub = '';
      proven = true;
      session.stepUp();
      waiting = () => undefined;
      rows = [];
      audit.mockReset();
      grant = namedGrant(capability, { organization_id: schoolId });
      const tables = grantTables(
        [staffGrant({ organization_id: schoolId }), grant],
        [],
        { tenant: TENANT, person: TEACHER, schools: [schoolId, otherSchool] },
      );
      grants = tables.access_grants.rows;
      // The profile names no school: the acting one is the only one granted.
      Object.assign(tables.profiles, {
        findUnique: async () => ({ organization_id: null }),
      });

      publications = [];
      const table = (list: Row[]) => ({
        findFirst: ({ where }: { where: Row }) =>
          list.find((x) => match(where, x)) ?? null,
        findMany: ({ where }: { where: Row }) =>
          list.filter((x) => match(where, x)),
        create: ({ data }: { data: Row }) => {
          const row = {
            ...data,
            id: intent(list.length + 11),
            created_at: new Date(),
          };
          list.unshift(row);
          return row;
        },
      });
      const db = {
        ...tables,
        ...auditFactsTableFake(),
        audit_logs: { create: audit },
        $queryRaw: (sql: TemplateStringsArray) =>
          sql[0]?.includes('clock_timestamp')
            ? [{ now: new Date() }]
            : proven
              ? session.read()
              : sessionAssurance().read(),
        $executeRaw: async () => {
          waiting();
          return 1;
        },
        $transaction: async (run: (tx: object) => Promise<object>) => run(db),
        idempotency_keys: idempotencyKeyStore(),
        tertiary_rule_events: table(rows),
        tertiary_registration_policies: table(late ? [] : publications),
        tertiary_late_transition_policies: table(late ? publications : []),
        tertiary_late_transition_permissions: {
          findFirst: () => ({
            id: 'permission',
            policy_version: 1,
          }),
        },
        tertiary_offering_publications: { findMany: () => [], count: () => 0 },
        // The semester belongs to this school (feature 88, the semester fence).
        tertiary_semester_links: table([
          {
            tenant_id: TENANT,
            organization_id: schoolId,
            semester_id: 'semester',
          },
        ]),
        tertiary_course_reservations: table([]),
        tertiary_course_versions: table([]),
        tertiary_catalogue_publications: table([]),
        tertiary_achievement_evidence: { count: () => 0 },
      };
      const mod = await Test.createTestingModule({
        imports: [RegistrationRulesModule],
        providers: [
          { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
        ],
      })
        .overrideProvider(PrismaService)
        .useValue(
          withPrincipalReads(db, [], { tenant: TENANT, school: schoolId }),
        )
        .overrideGuard(SupabaseGuard)
        .useValue({
          canActivate(ctx: ExecutionContext) {
            ctx.switchToHttp().getRequest().user = {
              ...person,
              tenant_id: TENANT,
            };
            return true;
          },
        })
        .compile();
      app = mod.createNestApplication({ logger: false });
      app.useGlobalPipes(
        new ValidationPipe({
          whitelist: true,
          forbidNonWhitelisted: true,
          transform: true,
        }),
      );
      await app.init();
      dbClient = app.get(PrismaService);
      switchHolder = (subject = 'reviewer') => {
        person.sub = subject;
        tables.profiles.rows[0].id = person.sub;
        for (const row of tables.access_grants.rows)
          row.principal_id = person.sub;
      };
    });
    let switchHolder: (subject?: string) => void;
    afterEach(async () => {
      await app?.close();
    });

    const send = (
      n = 4,
      baseVersion = 0,
      action = 'draft',
      extra: Row = {},
      header = true,
    ) => {
      const post = request(app.getHttpServer()).post(path);
      if (header) post.set('Idempotency-Key', intent(n));
      return post.send({
        schoolId,
        action,
        baseVersion,
        intentId: intent(n),
        reason: 'review',
        ...(action === 'draft'
          ? { effectiveFrom: '2025-01-01', ...terms }
          : {}),
        ...extra,
      });
    };
    const read = () =>
      request(app.getHttpServer()).get(path).query({ schoolId });
    const evaluate = () =>
      late
        ? resolveTransitionWindow(dbClient, {
            tenantId: TENANT,
            organizationId: schoolId,
            kind: 'drop',
            studentId: 'student',
            offeringId: 'course',
            targetOfferingId: null,
            latePermissionId: 'permission',
            offeringIds: ['course'],
            windowSemester: {
              id: 'semester',
              registration_start: new Date(0),
              add_drop_deadline: new Date(1),
            },
            now: new Date(),
          })
        : assertLoadKindsPublished(dbClient, leaf, { credits: 1 });
    it('requires independent publication before the real readers admit', async () => {
      expect((await read().expect(200)).body.items).toEqual([]);
      await expect(evaluate()).rejects.toThrow();
      await send().expect(201);
      await expect(evaluate()).rejects.toThrow();
      await send(5, 1, 'publish').expect(403);
      grant.operations = [`tertiary.${family}.publish`];
      await send(5, 1, 'publish').expect(409);
      switchHolder();
      await send(6, 1, 'publish').expect(201);
      if (late)
        expect(await evaluate()).toMatchObject({
          lateOverride: {
            academicNotation: 'W',
            noticeDecision: 'pending',
            refundDecision: 'not_required',
          },
        });
      else {
        await expect(evaluate()).resolves.toBeUndefined();
        await expect(
          assertLoadKindsPublished(dbClient, leaf, { hours: 1 }),
        ).rejects.toThrow();
        expect(
          await loadRegistrationSources(
            dbClient,
            leaf,
            'student',
            { academic_year_id: 'year', semester: 1 },
            [],
            new Date(),
          ),
        ).toMatchObject({
          loadLimits: { credits: 20 },
          accommodationAuthority: 'Registrar',
        });
      }
      expect((await read().expect(200)).body.items).toHaveLength(2);
      expect(audit).toHaveBeenCalledTimes(2);
    });
    it('rejects invalid terms, stale drafts and changed intents', async () => {
      await send(
        3,
        0,
        'draft',
        late
          ? { transitionKinds: ['add'] }
          : { limits: [{ kind: '', limit: -1 }] },
      ).expect(400);
      await send().expect(201);
      await send(4, 0, 'draft', { reason: 'changed' }, false).expect(409);
      await send(5, 1).expect(201);
      switchHolder();
      grant.operations = [`tertiary.${family}.publish`];
      await send(6, 1, 'publish').expect(409);
      await send(7, 2, 'publish').expect(201);
      await send(7, 2, 'publish', { reason: 'changed' }, false).expect(409);
    });
    it.each(['draft', 'publish'])(
      'locks and rechecks %s including replay',
      async (action) => {
        const publish = action === 'publish';
        if (publish) {
          await send().expect(201);
          switchHolder();
          grant.operations = [`tertiary.${family}.publish`];
        }
        const act = () => send(9, publish ? 1 : 0, action);
        waiting = () => {
          throw new Prisma.PrismaClientKnownRequestError('conflict', {
            code: 'P2034',
            clientVersion: 'test',
          });
        };
        await act().expect(409);
        waiting = () => undefined;
        person.actorSub = 'support';
        await act().expect(403);
        person.actorSub = '';
        for (const change of [
          { organization_id: otherSchool },
          { tenant_id: 'other' },
          { operations: [] },
        ]) {
          const previous = { ...grant };
          Object.assign(grant, change);
          await act().expect(403);
          Object.assign(grant, previous);
        }
        proven = false;
        await act().expect(403);
        proven = true;
        waiting = () => {
          grant.status = 'ENDED';
        };
        await act().expect(403);
        grant.status = 'ACTIVE';
        waiting = () => {
          proven = false;
        };
        await act().expect(403);
        proven = true;
        waiting = () => undefined;
        await act().expect(201);
        await act().expect(201);
        waiting = () => {
          proven = false;
        };
        await act().expect(403);
        proven = true;
        waiting = () => {
          grant.status = 'ENDED';
        };
        await act().expect(403);
        grant.status = 'ACTIVE';
        waiting = () => undefined;
        grants.push(
          staffGrant({
            id: intent(20),
            principal_id: person.sub,
            organization_id: otherSchool,
          }),
          { ...grant, id: intent(21), organization_id: otherSchool },
        );
        await act().expect(403);
        expect(rows).toHaveLength(publish ? 2 : 1);
      },
    );
    it('supersedes only when effective and never falls back to a removed kind', async () => {
      await send().expect(201);
      switchHolder();
      grant.operations = [`tertiary.${family}.publish`];
      await send(6, 1, 'publish').expect(201);
      const first = publications[0];
      const replacement = late
        ? { transitionKinds: ['swap'] }
        : { limits: [{ kind: 'units', limit: 5 }] };
      for (const [offset, effectiveFrom] of [
        '2099-01-01',
        '2026-01-01',
      ].entries()) {
        switchHolder(TEACHER);
        grant.operations = [capability];
        const base = 2 + offset * 2;
        await send(30 + base, base, 'draft', {
          ...replacement,
          effectiveFrom,
        }).expect(201);
        switchHolder();
        grant.operations = [`tertiary.${family}.publish`];
        await send(31 + base, base + 1, 'publish').expect(201);
        if (offset === 0) await expect(evaluate()).resolves.not.toBeNull();
        else await expect(evaluate()).rejects.toThrow();
      }
      expect(publications).toHaveLength(3);
      expect(first.version).toBe(1);
    });
    it('retains an uncertain key', async () => {
      audit.mockRejectedValueOnce(new Error('unknown'));
      await send().expect(500);
      rows.splice(0);
      expect((await send()).status).not.toBe(201);
      expect(audit).toHaveBeenCalledTimes(1);
    });
  },
);
