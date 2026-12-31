/**
 * J166 (feature 27 FR-012..FR-016): the operator routes of published offline
 * versions through the real platform guard. Only the session is stubbed.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { MFA_PROOF_MODE_KEY } from '../auth/mfa-proof.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  ADMIN,
  grantStoreFake,
  matches,
  OPERATOR,
  SCHOOL_A2,
  seedGrant,
  seedOperator,
  table,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { PrismaService } from '../prisma/prisma.service';
import { OfflineBoundaryAdminController } from './offline-boundary-admin.controller';
import { OfflineBoundaryAdminService } from './offline-boundary-admin.service';

const BASE = '/platform/offline-boundaries';
const CAPTURE = 'attendance.capture.commit';
const ID = '7f000000-0000-4000-8000-000000000001';
type Row = Record<string, unknown>;

function world() {
  const db = grantStoreFake();
  const rows = table([], []);
  const boundary = Object.assign(rows, {
    updateMany: jest.fn((a: { where: Row; data: Row }) => {
      const hits = rows.rows.filter((r) => matches(r, a.where));
      hits.forEach((r) => Object.assign(r, a.data));
      return Promise.resolve({ count: hits.length });
    }),
  });
  Object.assign(db, { surface_offline_boundary: boundary });
  seedOperator(db);
  // A school administrator of another school: a live grant, not a platform one.
  seedGrant(db, {
    tenant_id: TENANT_A,
    organization_id: SCHOOL_A2,
    principal_id: ADMIN,
  });
  return { db, boundary };
}

describe('J166 offline boundary operator routes', () => {
  let app: INestApplication;
  let state: ReturnType<typeof world>;
  let session: { sub: string; actorSub?: string };
  const prisma: Record<string, unknown> = {};

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [OfflineBoundaryAdminController],
      providers: [
        OfflineBoundaryAdminService,
        PlatformOperatorGrantGuard,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          Object.assign(context.switchToHttp().getRequest<object>(), {
            user: { ...session },
          });
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(() => {
    state = world();
    Object.assign(prisma, state.db);
    session = { sub: OPERATOR };
  });

  const server = () => request(app.getHttpServer());
  const publish = (body: object = { catalogue_operation_id: CAPTURE }) =>
    server().post(BASE).send(body);
  const withdraw = (id: string) => server().post(`${BASE}/${id}/withdrawal`);
  const stored = () => state.boundary.rows;

  describe('AC-J166-1 only a listed operation can be published', () => {
    it.each([
      'finance.payment.initiate',
      'authz.role_grant.issue',
      'grades.publication.publish',
      'privacy.subject.erase',
      'grades.upsert',
    ])('refuses %s and stores nothing', async (operation) => {
      const response = await publish({ catalogue_operation_id: operation });
      expect(response.status).toBe(400);
      expect(stored()).toHaveLength(0);
    });

    it('refuses a typed custody class, retention rule or time', async () => {
      for (const extra of [
        { custody_class: 'anything' },
        { retention_rule: 'forever' },
        { effective_from: '2030-01-01T00:00:00.000Z' },
      ]) {
        const response = await publish({
          catalogue_operation_id: CAPTURE,
          ...extra,
        });
        expect(response.status).toBe(400);
      }
      expect(stored()).toHaveLength(0);
    });

    it('offers the closed list to choose from', async () => {
      const response = await server().get(`${BASE}/options`);
      expect(response.status).toBe(200);
      const body = response.body as { operations: Row[] };
      expect(body.operations.map((o) => o.catalogue_operation_id)).toEqual([
        CAPTURE,
      ]);
    });
  });

  describe('AC-J166-2 publication', () => {
    it('fixes the row server-side and marks retention for counsel', async () => {
      const before = Date.now();
      const response = await publish();
      expect(response.status).toBe(201);
      expect(stored()).toHaveLength(1);
      const row = stored()[0];
      expect(row).toMatchObject({
        profile_id: 'FIRST_SCHOOL_PORTAL_V1',
        surface: 'native',
        catalogue_operation_id: CAPTURE,
        effective_to: null,
      });
      expect(row.retention_rule).toContain('PROVISIONAL, FOR COUNSEL');
      expect((row.effective_from as Date).getTime()).toBeGreaterThanOrEqual(
        before,
      );
    });

    it('refuses a second open version of the same operation', async () => {
      await publish();
      const again = await publish();
      expect(again.status).toBe(409);
      expect(stored()).toHaveLength(1);
    });
  });

  describe('AC-J166-3 withdrawal is at once', () => {
    it('ends every open version at the server time', async () => {
      await publish();
      const first = stored()[0];
      // A racing second publication leaves two open versions of one operation.
      stored().push({
        ...first,
        id: ID,
        effective_from: new Date(Date.now() - 5),
      });
      const response = await withdraw(first.id as string);
      expect(response.status).toBe(201);
      for (const row of stored()) {
        const ended = row.effective_to as Date;
        expect(ended.getTime()).toBeLessThanOrEqual(Date.now() + 5);
        expect(ended.getTime()).toBeGreaterThan(
          (row.effective_from as Date).getTime() - 1,
        );
      }
    });

    it('refuses a second withdrawal and an unknown id', async () => {
      await publish();
      const id = stored()[0].id as string;
      await withdraw(id);
      expect((await withdraw(id)).status).toBe(409);
      expect((await withdraw(ID)).status).toBe(404);
    });

    it('lists each version with its state', async () => {
      await publish();
      await withdraw(stored()[0].id as string);
      const response = await server().get(BASE);
      expect(response.status).toBe(200);
      expect((response.body as { items: Row[] }).items[0]).toMatchObject({
        state: 'WITHDRAWN',
      });
    });
  });

  describe('AC-J166-4 who is refused, and what is audited', () => {
    const calls = () => [
      () => server().get(BASE),
      () => server().get(`${BASE}/options`),
      () => publish(),
      () => withdraw(ID),
    ];

    it.each([
      ['a person with no grant', { sub: 'nobody' }],
      ['a school administrator of another school', { sub: ADMIN }],
      ['a support session', { sub: OPERATOR, actorSub: 'support-1' }],
    ])('refuses %s on all four routes', async (_who, who) => {
      session = who;
      for (const call of calls()) expect((await call()).status).toBe(403);
      expect(stored()).toHaveLength(0);
    });

    it('asks a second factor on every route', () => {
      const proto = OfflineBoundaryAdminController.prototype as unknown as Row;
      for (const handler of ['list', 'options', 'publish', 'withdraw']) {
        expect(
          Reflect.getMetadata(MFA_PROOF_MODE_KEY, proto[handler] as object),
        ).toBe('required');
      }
    });

    it('writes one control-plane audit fact per publication and withdrawal', async () => {
      await publish();
      await withdraw(stored()[0].id as string);
      expect(
        state.db.control_plane_audit_facts.rows.map((r) => r.action),
      ).toEqual([
        'offline.boundary.version.published',
        'offline.boundary.version.withdrawn',
      ]);
      expect(state.db.control_plane_audit_facts.rows[0]).toMatchObject({
        actor_id: OPERATOR,
      });
    });
  });
});
