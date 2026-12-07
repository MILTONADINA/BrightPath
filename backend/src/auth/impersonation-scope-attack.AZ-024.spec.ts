import { HttpException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ImpersonationService } from './impersonation.service';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * AZ-024 attack suite (INV-AUTHZ-059). Every hostile call runs against a fake
 * database that answers ONLY through the predicates the real SQL carries, so a
 * dropped tenant/school/admin predicate returns foreign rows and fails a test.
 */

const TENANT = '00000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '00000000-0000-4000-8000-000000000002';
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '00000000-0000-4000-8000-00000000000b';
const ADMIN_X = '00000000-0000-4000-8000-0000000000a1'; // admin, school A
const ADMIN_Y = '00000000-0000-4000-8000-0000000000b1'; // admin, school B
const TEACHER_A = '00000000-0000-4000-8000-0000000000a2';
const TEACHER_B = '00000000-0000-4000-8000-0000000000b2';
const LOCKED_B = '00000000-0000-4000-8000-0000000000b3';
const OWNER_A = '00000000-0000-4000-8000-0000000000a3';
const PLATFORM_IN_A = '00000000-0000-4000-8000-0000000000a4';
const DUAL_ROLE_A = '00000000-0000-4000-8000-0000000000a5';
const FOREIGN = '00000000-0000-4000-8000-0000000000c1';
const MISSING = '00000000-0000-4000-8000-0000000000ff';

interface Profile {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  school_id: string | null;
  status: string;
  email: string;
}
interface RoleRow {
  user_id: string;
  tenant_id: string | null;
  role: string;
  organization_id: string | null;
}
interface LogRow {
  id: string;
  admin_id: string;
  target_user_id: string;
  tenant_id: string;
  expires_at: Date;
  ended_at: Date | null;
  started_at: Date;
}

const profile = (
  id: string,
  school: string,
  status = 'active',
  tenant = TENANT,
): Profile => ({
  id,
  tenant_id: tenant,
  organization_id: school,
  school_id: school,
  status,
  email: `${id.slice(-2)}@example.test`,
});

function sqlOf(query: unknown, rest: unknown[]) {
  if (Array.isArray(query)) return { text: query.join('?'), values: rest };
  const sql = query as { strings: string[]; values: unknown[] };
  return { text: sql.strings.join('?'), values: sql.values };
}

function makeDb() {
  const profiles: Profile[] = [
    profile(ADMIN_X, SCHOOL_A),
    profile(ADMIN_Y, SCHOOL_B),
    profile(TEACHER_A, SCHOOL_A),
    profile(TEACHER_B, SCHOOL_B),
    profile(LOCKED_B, SCHOOL_B, 'locked'),
    profile(OWNER_A, SCHOOL_A),
    profile(PLATFORM_IN_A, SCHOOL_A),
    profile(DUAL_ROLE_A, SCHOOL_A),
    profile(FOREIGN, SCHOOL_A, 'active', OTHER_TENANT),
  ];
  const organizations = [
    { id: SCHOOL_A, tenant_id: TENANT },
    { id: SCHOOL_B, tenant_id: TENANT },
  ];
  const roles: RoleRow[] = [
    {
      user_id: ADMIN_X,
      tenant_id: TENANT,
      role: 'admin',
      organization_id: SCHOOL_A,
    },
    {
      user_id: ADMIN_Y,
      tenant_id: TENANT,
      role: 'admin',
      organization_id: SCHOOL_B,
    },
    {
      user_id: TEACHER_A,
      tenant_id: TENANT,
      role: 'teacher',
      organization_id: SCHOOL_A,
    },
    {
      user_id: TEACHER_B,
      tenant_id: TENANT,
      role: 'teacher',
      organization_id: SCHOOL_B,
    },
    {
      user_id: LOCKED_B,
      tenant_id: TENANT,
      role: 'teacher',
      organization_id: SCHOOL_B,
    },
    {
      user_id: OWNER_A,
      tenant_id: TENANT,
      role: 'owner',
      organization_id: SCHOOL_A,
    },
    {
      user_id: PLATFORM_IN_A,
      tenant_id: TENANT,
      role: 'teacher',
      organization_id: SCHOOL_A,
    },
    {
      user_id: PLATFORM_IN_A,
      tenant_id: null,
      role: 'super_admin',
      organization_id: null,
    },
    {
      user_id: DUAL_ROLE_A,
      tenant_id: TENANT,
      role: 'teacher',
      organization_id: SCHOOL_A,
    },
    {
      user_id: DUAL_ROLE_A,
      tenant_id: TENANT,
      role: 'admin',
      organization_id: SCHOOL_B,
    },
    {
      user_id: FOREIGN,
      tenant_id: OTHER_TENANT,
      role: 'teacher',
      organization_id: SCHOOL_A,
    },
  ];
  const logs: LogRow[] = [];
  const audits: Array<{ user_id: unknown; action: unknown }> = [];
  const updates: string[] = [];

  const queryRaw = jest.fn(async (query: unknown, ...rest: unknown[]) => {
    const { text, values } = sqlOf(query, rest);
    if (text.includes('FROM user_roles')) {
      const [userId, tenantId] = values;
      return roles
        .filter((r) => r.user_id === userId)
        .filter((r) =>
          values.length > 1
            ? r.tenant_id === tenantId || r.tenant_id === null
            : r.tenant_id === null,
        )
        .map(({ role, organization_id }) => ({ role, organization_id }));
    }
    if (text.includes('INSERT INTO impersonation_logs')) {
      const [admin_id, target_user_id, , started_at, expires_at, tenant_id] =
        values as [string, string, string, Date, Date, string];
      const id = `00000000-0000-4000-9000-${String(logs.length + 1).padStart(12, '0')}`;
      logs.push({
        id,
        admin_id,
        target_user_id,
        tenant_id,
        started_at,
        expires_at,
        ended_at: null,
      });
      return [{ id }];
    }
    if (text.includes('FROM impersonation_logs il')) {
      const [sessionId, tenantId] = values;
      return logs
        .filter((l) => l.id === sessionId)
        .filter((l) => values.length < 2 || l.tenant_id === tenantId)
        .flatMap((l) => {
          const target = profiles.find(
            (p) => p.id === l.target_user_id && p.tenant_id === l.tenant_id,
          );
          return target
            ? [
                {
                  ...l,
                  organization_id: target.organization_id,
                  school_id: target.school_id,
                },
              ]
            : [];
        });
    }
    if (text.includes('FROM impersonation_logs WHERE id')) {
      // Bind each `<column> = ?` predicate by name: a dropped predicate widens
      // the match, exactly as it would in Postgres.
      const columns = [...text.matchAll(/(\w+) = \?/g)].map((m) => m[1]);
      return logs.filter((l) =>
        columns.every((column, i) => l[column as keyof LogRow] === values[i]),
      );
    }
    throw new Error(`unexpected $queryRaw: ${text}`);
  });

  const executeRaw = jest.fn(async (query: unknown, ...rest: unknown[]) => {
    const { text, values } = sqlOf(query, rest);
    if (text.includes('INSERT INTO audit_logs')) {
      audits.push({ user_id: values[0], action: values[1] });
      return 1;
    }
    if (text.includes('UPDATE impersonation_logs')) {
      const [sessionId, tenantId] = values;
      const row = logs.find(
        (l) =>
          l.id === sessionId && l.tenant_id === tenantId && l.ended_at === null,
      );
      if (!row) return 0;
      row.ended_at = new Date();
      updates.push(row.id);
      return 1;
    }
    throw new Error(`unexpected $executeRaw: ${text}`);
  });

  const prisma = {
    $queryRaw: queryRaw,
    $executeRaw: executeRaw,
    $transaction: jest.fn(async (cb: (tx: unknown) => unknown) => cb(prisma)),
    profiles: {
      findFirst: jest.fn(
        async ({ where }: { where: { id: string; tenant_id: unknown } }) => {
          const hit = profiles.find(
            (p) =>
              p.id === where.id &&
              (typeof where.tenant_id === 'string'
                ? p.tenant_id === where.tenant_id
                : true),
          );
          return hit ?? null;
        },
      ),
    },
    organizations: {
      findFirst: jest.fn(
        async ({ where }: { where: { id: string; tenant_id: string } }) =>
          organizations.find(
            (o) => o.id === where.id && o.tenant_id === where.tenant_id,
          ) ?? null,
      ),
    },
  };
  return { prisma, logs, audits, updates };
}

async function build() {
  const db = makeDb();
  const moduleRef = await Test.createTestingModule({
    providers: [
      ImpersonationService,
      { provide: PrismaService, useValue: db.prisma },
    ],
  }).compile();
  return { db, service: moduleRef.get(ImpersonationService) };
}

async function refusal(p: Promise<unknown>) {
  try {
    await p;
  } catch (error) {
    if (!(error instanceof HttpException)) throw error;
    return {
      type: error.constructor.name,
      status: error.getStatus(),
      body: error.getResponse(),
    };
  }
  throw new Error('expected a refusal, the call succeeded');
}

const scopeA: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [SCHOOL_A],
};
const scopeB: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [SCHOOL_B],
};
const start = (service: ImpersonationService, admin: string, target: string) =>
  service.startImpersonation(admin, TENANT, {
    targetUserId: target,
    reason: 'AZ-024 support check',
  });

describe('AZ-024 (a): impersonation across schools', () => {
  it('AZ-024a: a school-A admin cannot impersonate a school-B user, and no session row is written', async () => {
    const { db, service } = await build();
    const out = await refusal(start(service, ADMIN_X, TEACHER_B));
    expect(out.status).toBe(403);
    expect(db.logs).toHaveLength(0);
    expect(db.audits).toHaveLength(0);
  });

  it('AZ-024a: a school-B target is refused exactly like a missing or foreign-tenant id (no existence leak)', async () => {
    const { db, service } = await build();
    const missing = await refusal(start(service, ADMIN_X, MISSING));
    const foreign = await refusal(start(service, ADMIN_X, FOREIGN));
    const otherSchool = await refusal(start(service, ADMIN_X, TEACHER_B));
    const otherSchoolLocked = await refusal(start(service, ADMIN_X, LOCKED_B));
    expect(foreign).toEqual(missing);
    expect(otherSchool).toEqual(missing);
    expect(otherSchoolLocked).toEqual(missing);
    expect(db.logs).toHaveLength(0);
  });

  it('AZ-024a: the role row that authorizes must cover the target school, not another row of the target', async () => {
    const { db, service } = await build();
    // ADMIN_Y holds admin only in school B; a school-A target stays refused.
    const out = await refusal(start(service, ADMIN_Y, TEACHER_A));
    expect(out).toEqual(await refusal(start(service, ADMIN_Y, MISSING)));
    expect(db.logs).toHaveLength(0);
  });
});

describe('AZ-024 (b): impersonation upward', () => {
  it('AZ-024b: an admin cannot impersonate a same-school owner', async () => {
    const { db, service } = await build();
    const out = await refusal(start(service, ADMIN_X, OWNER_A));
    expect(out.status).toBe(403);
    expect(db.logs).toHaveLength(0);
  });

  it('AZ-024b: an admin cannot impersonate a same-school user holding a tenant-less platform role', async () => {
    const { db, service } = await build();
    const out = await refusal(start(service, ADMIN_X, PLATFORM_IN_A));
    expect(out.status).toBe(403);
    expect(db.logs).toHaveLength(0);
  });

  it('AZ-024b: a target whose equal role sits in another school of the tenant is still refused', async () => {
    const { db, service } = await build();
    const out = await refusal(start(service, ADMIN_X, DUAL_ROLE_A));
    expect(out.status).toBe(403);
    expect(db.logs).toHaveLength(0);
  });

  it('AZ-024b: an admin cannot impersonate themselves', async () => {
    const { db, service } = await build();
    const out = await refusal(start(service, ADMIN_X, ADMIN_X));
    expect(out.status).toBe(403);
    expect(db.logs).toHaveLength(0);
  });
});

describe('AZ-024 (c): another admin acting on X’s session', () => {
  async function startedByX() {
    const built = await build();
    const { session } = await start(built.service, ADMIN_X, TEACHER_A);
    return { ...built, sessionId: session.id };
  }

  it('AZ-024c: admin Y cannot log an action (act/extend) on admin X’s session', async () => {
    const { db, service, sessionId } = await startedByX();
    const out = await refusal(
      service.logImpersonationAction(sessionId, ADMIN_Y, TENANT, {
        action: 'view_profile',
      }),
    );
    expect(out.status).toBe(403);
    expect(out).toEqual(
      await refusal(
        service.logImpersonationAction(MISSING, ADMIN_Y, TENANT, {
          action: 'view_profile',
        }),
      ),
    );
    expect(db.audits).toHaveLength(0);
  });

  it('AZ-024c: a school-B admin cannot end a school-A session, and nothing is written', async () => {
    const { db, service, sessionId } = await startedByX();
    const out = await refusal(
      service.endImpersonation(sessionId, ADMIN_Y, TENANT, scopeB),
    );
    expect(out.status).toBeGreaterThanOrEqual(403);
    expect(db.updates).toHaveLength(0);
    expect(db.audits).toHaveLength(0);
    expect(db.logs[0].ended_at).toBeNull();
  });

  it('AZ-024c: a session id from another tenant is not found, and nothing is written', async () => {
    const { db, service, sessionId } = await startedByX();
    const out = await refusal(
      service.endImpersonation(sessionId, ADMIN_X, OTHER_TENANT, scopeA),
    );
    expect(out.status).toBe(404);
    expect(db.updates).toHaveLength(0);
  });
});

describe('AZ-024 control: an in-scope, lower-authority impersonation still works', () => {
  it('AZ-024: a school-A admin starts, acts on and ends a session for a school-A teacher', async () => {
    const { db, service } = await build();
    const { session } = await start(service, ADMIN_X, TEACHER_A);
    expect(db.logs).toHaveLength(1);
    expect(db.logs[0]).toMatchObject({
      admin_id: ADMIN_X,
      target_user_id: TEACHER_A,
      tenant_id: TENANT,
    });
    await expect(
      service.logImpersonationAction(session.id, ADMIN_X, TENANT, {
        action: 'view_profile',
      }),
    ).resolves.toEqual({ success: true });
    await expect(
      service.endImpersonation(session.id, ADMIN_X, TENANT, scopeA),
    ).resolves.toEqual({ success: true });
    expect(db.updates).toEqual([session.id]);
    expect(db.audits.map((a) => a.action)).toEqual([
      'impersonation.view_profile',
      'impersonation.ended',
    ]);
  });
});
