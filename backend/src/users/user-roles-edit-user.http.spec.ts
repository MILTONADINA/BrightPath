import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { asPrisma, matches, type Row } from '../common/testing/in-memory-where';
import {
  authorityAwareQueryRaw,
  roleRemovalTxModels,
} from './users-assurance.spec-helper';
import { UserRolesController } from './user-roles.controller';
import { UsersRolesAdminService } from './users-roles-admin.service';

/**
 * Edit User (PUT /user-roles/:id/account) writes only what the person changed
 * on the screen, measured against the rows stored at write time (cloud-repair
 * rows EU-1 to EU-4, clause id needed).
 *
 * Real route, RolesGuard, RecentReauthGuard, service and transaction helper.
 * Only SupabaseGuard is stubbed, to supply the session. The route admits role
 * labels only, so the actor here is a label holder, not a grant-only holder.
 */
const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const ACTOR = '00000000-0000-4000-8000-0000000000ad';
const TARGET = '00000000-0000-4000-8000-0000000000f1';

describe('Edit User writes from stored state', () => {
  let app: INestApplication;
  let rows: Row[] = [];
  const snapshot = requestSnapshotReads({ tenantId: TENANT });
  const find = ({ where }: { where: Row }) =>
    Promise.resolve(rows.filter((row) => matches(row, where)));
  const db = {
    ...snapshot,
    ...roleRemovalTxModels(),
    user_sessions: {
      ...roleRemovalTxModels().user_sessions,
      ...snapshot.user_sessions,
    },
    $queryRaw: authorityAwareQueryRaw([{ has_verified_factor: false }]),
    profiles: {
      ...snapshot.profiles,
      findFirst: jest.fn(async () => ({ id: TARGET, email: null })),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    user_roles: {
      findMany: jest.fn(find),
      findFirst: jest.fn(async (args: { where: Row }) => {
        return (await find(args))[0] ?? null;
      }),
      createMany: jest.fn(async ({ data }: { data: Row[] }) => {
        for (const row of data) {
          if (rows.some((held) => matches(held, row))) continue;
          rows.push({ id: `row-${rows.length}`, ...row });
        }
        return { count: data.length };
      }),
      deleteMany: jest.fn(async ({ where }: { where: Row }) => {
        const kept = rows.filter((row) => !matches(row, where));
        const count = rows.length - kept.length;
        rows = kept;
        return { count };
      }),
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
      controllers: [UserRolesController],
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
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });
  afterAll(async () => app.close());

  const row = (
    user_id: string,
    role: string,
    organization_id: string | null,
  ): Row => ({
    id: `${user_id}-${role}-${organization_id ?? 'all'}`,
    user_id,
    tenant_id: TENANT,
    organization_id,
    role,
  });
  const held = () =>
    rows
      .filter((r) => r.user_id === TARGET)
      .map((r) => `${r.role as string}@${r.organization_id ? 'A' : 'all'}`)
      .sort();
  const seed = (actorSchool: string | null, ...target: Row[]) => {
    rows = [row(ACTOR, 'admin', actorSchool), ...target];
  };
  const manageRoles = (roles: string[]) =>
    request(app.getHttpServer()).put(`/user-roles/${TARGET}`).send({ roles });
  const editUser = (body: Record<string, unknown>) =>
    request(app.getHttpServer())
      .put(`/user-roles/${TARGET}/account`)
      .send({ full_name: 'Sample Person', ...body });

  it.each([
    ['school', SCHOOL_A, 'A'],
    ['tenant-wide', null, 'all'],
  ])(
    'EU-1 %s admin: a removed role does not come back through Edit User',
    async (_label, school, scope) => {
      seed(school, row(TARGET, 'teacher', school));
      expect((await manageRoles([])).status).toBe(200);
      expect(held()).toEqual([]);

      const saved = await editUser({
        phone: '+254700000001',
        roles: ['teacher'],
        shown_roles: ['teacher'],
      });

      expect(saved.status).toBe(200);
      expect(held()).not.toContain(`teacher@${scope}`);
      expect(held()).toEqual([]);
    },
  );

  it('EU-1 keeps a role granted elsewhere after the screen was read', async () => {
    seed(SCHOOL_A, row(TARGET, 'teacher', SCHOOL_A));
    expect((await manageRoles(['teacher', 'librarian'])).status).toBe(200);

    const saved = await editUser({
      roles: ['teacher'],
      shown_roles: ['teacher'],
    });

    expect(saved.status).toBe(200);
    expect(held()).toEqual(['librarian@A', 'teacher@A']);
  });

  it("EU-2 tenant-wide admin: an unchanged school role stays that school's", async () => {
    seed(null, row(TARGET, 'teacher', SCHOOL_A));

    const saved = await editUser({
      phone: '+254700000001',
      roles: ['teacher'],
      shown_roles: ['teacher'],
    });

    expect(saved.status).toBe(200);
    expect(held()).toEqual(['teacher@A']);
  });

  it('EU-2 writes only the newly ticked role beside an unchanged school role', async () => {
    seed(null, row(TARGET, 'teacher', SCHOOL_A));

    const saved = await editUser({
      roles: ['teacher', 'librarian'],
      shown_roles: ['teacher'],
    });

    expect(saved.status).toBe(200);
    expect(held()).toEqual(['librarian@all', 'teacher@A']);
  });

  it('EU-3 tenant-wide admin: unticking removes the role where it was read', async () => {
    seed(null, row(TARGET, 'teacher', SCHOOL_A), row(TARGET, 'teacher', null));

    const saved = await editUser({ roles: [], shown_roles: ['teacher'] });

    expect(saved.status).toBe(200);
    expect(held()).toEqual([]);
  });

  it('EU-4 refuses a save that does not say what the screen showed', async () => {
    seed(SCHOOL_A);

    const saved = await editUser({ roles: ['teacher'] });

    expect(saved.status).toBe(400);
    expect(held()).toEqual([]);
  });
});
