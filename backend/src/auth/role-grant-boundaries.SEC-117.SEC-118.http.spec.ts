import {
  type ExecutionContext,
  type INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { asPrisma, type Row } from '../common/testing/in-memory-where';
import { UserRolesController } from '../users/user-roles.controller';
import { UsersRolesAdminService } from '../users/users-roles-admin.service';
import { RolesContextsController } from './roles-contexts.controller';
import { SupabaseGuard } from './supabase.guard';
import { requestSnapshotReads } from './request-snapshot-prisma.spec-helper';
import {
  ACTOR,
  TENANT,
  FOREIGN_TENANT,
  SCHOOL,
  SIBLING_SCHOOL,
  FOREIGN_SCHOOL,
  LOCAL,
  SIBLING,
  FOREIGN,
  MISSING,
  table,
} from './school-existence-opacity.spec-helper';

// Synthetic authentication and predicate-evaluating persistence; real route,
// role, reauthentication and target authorization. No database is started.
describe('SEC-117 SEC-118 role grant HTTP boundaries', () => {
  let app: INestApplication;
  let actorOrganization: string | null = null;
  const unplaced = 'd0000000-0000-4000-8000-000000000004';
  const snapshot = requestSnapshotReads({ tenantId: TENANT });
  const profiles = table([
    { id: LOCAL, tenant_id: TENANT, organization_id: SCHOOL },
    { id: SIBLING, tenant_id: TENANT, organization_id: SIBLING_SCHOOL },
    { id: FOREIGN, tenant_id: FOREIGN_TENANT, organization_id: FOREIGN_SCHOOL },
    { id: unplaced, tenant_id: TENANT, organization_id: null },
  ]);
  const roles = table([]);
  const db = {
    ...snapshot,
    profiles: {
      ...snapshot.profiles,
      ...profiles,
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    organizations: table([
      { id: SCHOOL, tenant_id: TENANT },
      { id: SIBLING_SCHOOL, tenant_id: TENANT },
      { id: FOREIGN_SCHOOL, tenant_id: FOREIGN_TENANT },
    ]),
    schools: table([]),
    user_roles: {
      ...roles,
      findMany: jest.fn(async ({ where }: { where: Row }) =>
        where.user_id === ACTOR
          ? [
              {
                role: 'admin',
                tenant_id: TENANT,
                organization_id: actorOrganization,
              },
            ]
          : [],
      ),
      createMany: jest.fn(async () => ({ count: 1 })),
      deleteMany: jest.fn(async () => ({ count: 0 })),
    },
    session_reauth_proofs: {
      findFirst: jest.fn(async () => ({
        authenticated_at: new Date(),
        method: 'mfa',
      })),
    },
    $executeRaw: jest.fn(async () => 1),
    $transaction: async <T>(
      fn: (tx: PrismaService) => Promise<T>,
    ): Promise<T> => fn(asPrisma(db)),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [RolesContextsController, UserRolesController],
      providers: [
        { provide: PrismaService, useValue: db },
        UsersRolesAdminService,
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            sub: ACTOR,
            tenant_id: TENANT,
            sessionId: 'test-session-1',
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication({ logger: false });
    app.useGlobalPipes(
      new ValidationPipe({ transform: true, whitelist: true }),
    );
    await app.init();
  });
  afterAll(async () => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    actorOrganization = null;
    db.user_roles.create.mockImplementation(
      async ({ data }: { data: Row }) => ({
        id: MISSING,
        ...data,
        created_at: null,
        updated_at: null,
      }),
    );
  });

  const grant = (route: string, target = LOCAL, organization_id?: string) => {
    const body = { user_id: target, role: 'teacher', organization_id };
    if (route === 'contexts')
      return request(app.getHttpServer())
        .post('/auth/roles/contexts')
        .send(body);
    if (route === 'assign')
      return request(app.getHttpServer()).post('/user-roles').send(body);
    return request(app.getHttpServer())
      .put(`/user-roles/${target}${route === 'account' ? '/account' : ''}`)
      .send({
        roles: ['teacher'],
        organization_id,
        // The account route also says what the screen showed.
        ...(route === 'account' && { shown_roles: [] }),
      });
  };
  const noWrites = () => {
    expect(db.profiles.updateMany).not.toHaveBeenCalled();
    expect(db.user_roles.create).not.toHaveBeenCalled();
    expect(db.user_roles.createMany).not.toHaveBeenCalled();
    expect(db.user_roles.deleteMany).not.toHaveBeenCalled();
  };

  it.each(['contexts', 'assign', 'replace', 'account'])(
    'SEC-117 %s tenant-wide admin cannot grant into a foreign or absent organization',
    async (route) => {
      expect((await grant(route, LOCAL, FOREIGN_SCHOOL)).status).toBe(404);
      expect((await grant(route, LOCAL, MISSING)).status).toBe(404);
      noWrites();
      expect((await grant(route, LOCAL, SCHOOL)).status).toBe(
        route === 'contexts' || route === 'assign' ? 201 : 200,
      );
    },
  );

  it.each(['contexts', 'assign'])(
    'SEC-118 %s school admin cannot adopt sibling, unplaced, foreign or absent profiles',
    async (route) => {
      actorOrganization = SCHOOL;
      for (const target of [SIBLING, unplaced, FOREIGN, MISSING]) {
        expect((await grant(route, target)).status).toBe(404);
        expect((await grant(route, target, SCHOOL)).status).toBe(404);
      }
      noWrites();
      expect((await grant(route, LOCAL)).status).toBe(201);
      expect(db.user_roles.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: TENANT,
            organization_id: SCHOOL,
            user_id: LOCAL,
          }),
        }),
      );
    },
  );

  it('SEC-118 a non-authorizing tenant-wide teacher row cannot donate target-profile scope', async () => {
    actorOrganization = SCHOOL;
    db.user_roles.findMany
      .mockResolvedValueOnce([
        { role: 'admin', tenant_id: TENANT, organization_id: SCHOOL },
        { role: 'teacher', tenant_id: TENANT, organization_id: null },
      ])
      .mockResolvedValueOnce([
        { role: 'admin', tenant_id: TENANT, organization_id: SCHOOL },
        { role: 'teacher', tenant_id: TENANT, organization_id: null },
      ]);
    expect((await grant('contexts', SIBLING)).status).toBe(404);
    noWrites();
  });

  it.each(['contexts', 'assign'])(
    'SEC-117 %s preserves intentional tenant-wide grants',
    async (route) => {
      expect((await grant(route, LOCAL)).status).toBe(201);
      expect(db.user_roles.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: TENANT,
            organization_id: null,
          }),
        }),
      );
    },
  );
});
