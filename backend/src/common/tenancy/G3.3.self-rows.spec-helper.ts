/**
 * INV-TENANCY-099: rows a session decides for its own account. The guard half
 * is the real BFF intake and SupabaseGuard (controlAuthorityMatrix 'SESSION');
 * the handler half proves it reads only the session's own rows.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { AuthController } from '../../auth/auth.controller';
import { SecurityService } from '../../security/security.service';
import { UsersProfileService } from '../../users/users-profile.service';
import { UsersController } from '../../users/users.controller';
import { UsersService } from '../../users/users.service';
import { UxJourneysCapabilitiesController } from '../../ux-journeys/ux-journeys-capabilities.controller';
import { UxJourneysCapabilitiesService } from '../../ux-journeys/ux-journeys-capabilities.service';
import {
  UX_OPERATION_GRANTS,
  UX_RELEASE_CATALOGUE,
} from '../../ux-journeys/release-catalogue.port';
import { SchoolStandingController } from '../../school-standing/school-standing.controller';
import {
  SCHOOL_STANDING,
  SchoolStanding,
} from '../../school-standing/school-standing.service';
import { SignupSchoolOfferController } from '../../signup-integration/signup-school-offer.controller';
import { SignupSchoolOfferService } from '../../signup-integration/signup-school-offer.service';
import { account } from '../../tenancy-lifecycle/trial-lifecycle.spec-helper';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import {
  ADMIN_A,
  LEAF_A1,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { controlAuthorityMatrix } from '../testing/control-authority-matrix.spec-helper';
import { prismaPromise } from '../testing/prisma-sql.spec-helper';
import type { CompiledRoute } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  grantWorld,
  IMPERSONATED,
  NAMES_SIBLING,
  outcome,
  requireHandler,
  same,
  SESSION_ID,
  sessionRequest,
  type Extra,
  type Prover,
  type RowResult,
} from './G3.3.row-kit.spec-helper';

export async function sessionGuard(route: CompiledRoute): Promise<RowResult> {
  const answers = await controlAuthorityMatrix(route, 'SESSION');
  return {
    actual: Object.fromEntries(
      Object.entries(answers).map(([k, v]) => [`guard.${k}`, v]),
    ),
    expected: {
      'guard.positive': 'ADMIT',
      'guard.sibling': 'ADMIT',
      'guard.foreignTenant': '401',
      'guard.impersonated': '401',
      'guard.beforeRevocation': 'ADMIT',
      'guard.afterRevocation': '401',
    },
  };
}

/** In-memory PostgreSQL (Jest cannot load PGlite, so an owned child does). */
const WORKER = `
import { PGlite } from '@electric-sql/pglite';
const db = new PGlite();
let queue = db.exec(\`
  CREATE TABLE user_roles (user_id uuid, tenant_id uuid, role text,
    organization_id uuid, department text, title text);
  CREATE TABLE profiles (id uuid, tenant_id uuid, organization_id uuid);
  CREATE TABLE students (id uuid, profile_id uuid, tenant_id uuid,
    organization_id uuid);
  CREATE TABLE guardians (id uuid, user_id uuid, tenant_id uuid);
  CREATE TABLE student_guardians (guardian_id uuid, student_id uuid,
    tenant_id uuid)\`);
process.on('message', (message) => {
  queue = queue.then(async () => {
    if (message.close) { await db.close(); process.disconnect(); return; }
    try {
      const result = await db.query(message.text, message.values);
      process.send({ rows: result.rows });
    } catch (error) {
      process.send({ error: String(error.message) });
    }
  });
});
`;

function postgres() {
  const child = spawn(process.execPath, ['--input-type=module', '-e', WORKER], {
    cwd: resolve(__dirname, '../../..'),
    env: {},
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
  });
  return {
    query: async (text: string, values: readonly unknown[] = []) => {
      const reply = once(child, 'message');
      child.send({ text, values });
      const [message] = (await reply) as [{ rows?: unknown[]; error?: string }];
      if (message.error) throw new Error(message.error);
      return message.rows ?? [];
    },
    close: async () => {
      const exited = once(child, 'exit');
      child.send({ close: true });
      await exited;
    },
  };
}

/** GET current roles: the handler's own SQL runs on PostgreSQL. */
export const proveSelfRoles: Prover = async (route) => {
  requireHandler(route, AuthController, 'getCurrentUserRoles');
  const guard = await sessionGuard(route);
  const db = postgres();
  try {
    const role = (user: string, tenant: string, name: string) =>
      db.query(
        'INSERT INTO user_roles (user_id, tenant_id, role) VALUES ($1, $2, $3)',
        [user, tenant, name],
      );
    await role(PRINCIPAL_A1, TENANT_A, 'teacher');
    await role(PRINCIPAL_A1, TENANT_B, 'own_role_in_another_tenant');
    await role(ADMIN_A, TENANT_A, 'another_account');
    const w = grantWorld();
    const grant = w.grant(TENANT_A, LEAF_A1, 'teacher');
    w.grant(TENANT_B, LEAF_A1, 'teacher');
    const prisma = {
      ...w.prisma,
      $queryRaw: (sql: TemplateStringsArray, ...values: unknown[]) =>
        prismaPromise(() =>
          db.query(
            sql.reduce((text, part, i) => `${text}$${i}${part}`),
            values,
          ),
        ),
    };
    const controller = await fromModule(AuthController, prisma, [
      { provide: SecurityService, useValue: {} },
    ]);
    const read = async (extra: Extra = {}) => {
      const answer = await controller.getCurrentUserRoles(
        sessionRequest(route, extra) as never,
      );
      return `roles=${answer.roles.join(',')} schools=${answer.grant_schools.join(',')}`;
    };
    const own = `roles=teacher schools=${LEAF_A1}`;
    const actual: Record<string, string> = { positive: await read() };
    for (const [name, extra] of Object.entries(NAMES_SIBLING))
      actual[name] = await read(extra);
    actual.impersonated = await read(IMPERSONATED);
    w.revoke(TENANT_A, grant);
    actual.afterGrantRevocation = await read();
    await db.query('DELETE FROM user_roles WHERE tenant_id = $1', [TENANT_A]);
    actual.afterRoleRemoval = await read();
    return {
      actual: { ...guard.actual, ...actual },
      expected: {
        ...guard.expected,
        positive: own,
        ...same(Object.keys(NAMES_SIBLING), own),
        impersonated: 'roles=teacher schools=',
        afterGrantRevocation: 'roles=teacher schools=',
        afterRoleRemoval: 'roles= schools=',
      },
    };
  } finally {
    await db.close();
  }
};

/**
 * GET school standing: the real handler and standing read the trial record of
 * the session's own tenant. The double answers a statement only when it binds
 * that tenant, so a read without the predicate returns nothing.
 */
export const proveSelfSchoolStanding: Prover = async (route) => {
  requireHandler(route, SchoolStandingController, 'read');
  const guard = await sessionGuard(route);
  const record = { ...account(), tenantId: TENANT_A, schoolId: LEAF_A1 };
  const standing = new SchoolStanding(
    {
      $queryRaw: ((statement: { text: string; values: unknown[] }) => {
        if (!statement.values.includes(TENANT_A)) return Promise.resolve([]);
        return Promise.resolve(
          statement.text.includes('SELECT school_id')
            ? [{ school_id: LEAF_A1 }]
            : [record],
        );
      }) as never,
    },
    { assertPractice: () => undefined },
    { now: () => record.startsAt },
  );
  const controller = await fromModule(SchoolStandingController, {}, [
    { provide: SCHOOL_STANDING, useValue: standing },
  ]);
  const read = async (extra: Extra = {}) => {
    let state = '';
    return outcome(
      async () => {
        const request = sessionRequest(route, extra);
        state = (await controller.read(request as never)).state;
      },
      () => `state=${state}`,
    );
  };
  const actual: Record<string, string> = { positive: await read() };
  for (const [name, extra] of Object.entries(NAMES_SIBLING))
    actual[name] = await read(extra);
  actual.impersonated = await read(IMPERSONATED);
  actual.otherTenantsOwnRead = await read({
    user: { sub: ADMIN_A, tenant_id: TENANT_B, sessionId: SESSION_ID },
  });
  return {
    actual: { ...guard.actual, ...actual },
    expected: {
      ...guard.expected,
      positive: 'state=trial',
      ...same(Object.keys(NAMES_SIBLING), 'state=trial'),
      // The session guard refuses an impersonated request before the handler.
      impersonated: 'state=trial',
      otherTenantsOwnRead: '404',
    },
  };
};

/**
 * GET school offer: the real handler and service read the founder
 * authorization of the session's own tenant and subject. The double answers
 * only a statement that binds both.
 */
export const proveSelfSchoolOffer: Prover = async (route) => {
  requireHandler(route, SignupSchoolOfferController, 'read');
  const guard = await sessionGuard(route);
  const offers = new SignupSchoolOfferService(
    {
      $queryRaw: (statement: { values: unknown[] }) =>
        Promise.resolve(
          [TENANT_A, PRINCIPAL_A1].every((v) => statement.values.includes(v))
            ? [
                {
                  school_id: LEAF_A1,
                  country_code: 'KE',
                  trial_days: 30,
                  terms_ref: 'terms',
                },
              ]
            : [],
        ),
    } as never,
    {
      require: () =>
        Promise.resolve({
          region_map: { id: 'map', countries: { KE: 'KENYA' } },
          price_list: { id: 'list', prices: { KENYA: {} } },
        }),
    } as never,
  );
  const standing = new SchoolStanding(
    { $queryRaw: (() => Promise.resolve([])) as never },
    { assertPractice: () => undefined },
  );
  const controller = await fromModule(SignupSchoolOfferController, {}, [
    { provide: SCHOOL_STANDING, useValue: standing },
    { provide: SignupSchoolOfferService, useValue: offers },
  ]);
  const read = async (extra: Extra = {}) => {
    let school = '';
    return outcome(
      async () => {
        const request = sessionRequest(route, extra);
        school = (await controller.read(request as never)).school_ref;
      },
      () => `school=${school}`,
    );
  };
  const own = `school=${LEAF_A1}`;
  const actual: Record<string, string> = { positive: await read() };
  for (const [name, extra] of Object.entries(NAMES_SIBLING))
    actual[name] = await read(extra);
  actual.impersonated = await read(IMPERSONATED);
  for (const [name, sub, tenant] of [
    ['otherTenant', PRINCIPAL_A1, TENANT_B],
    ['notTheOwner', ADMIN_A, TENANT_A],
  ])
    actual[name] = await read({
      user: { sub, tenant_id: tenant, sessionId: SESSION_ID },
    });
  return {
    actual: { ...guard.actual, ...actual },
    expected: {
      ...guard.expected,
      positive: own,
      ...same(Object.keys(NAMES_SIBLING), own),
      impersonated: '403',
      otherTenant: '403',
      notTheOwner: '403',
    },
  };
};

/** GET password status: the handler reads the session's own profile only. */
export const proveSelfPasswordStatus: Prover = async (route) => {
  requireHandler(route, UsersController, 'getPasswordStatus');
  const guard = await sessionGuard(route);
  const profiles = table(
    [
      { id: PRINCIPAL_A1, must_change_password: false },
      { id: ADMIN_A, must_change_password: true },
    ],
    [],
  );
  const users = await fromModule(UsersService, { profiles }, [
    { provide: UsersProfileService, useValue: {} },
    { provide: 'SUPABASE_CLIENT', useValue: {} },
  ]);
  const controller = await fromModule(UsersController, {}, [
    { provide: UsersService, useValue: users },
    { provide: SecurityService, useValue: {} },
  ]);
  const read = async (sub: string) =>
    String((await controller.getPasswordStatus({ sub })).must_change_password);
  return {
    actual: {
      ...guard.actual,
      ownFlag: await read(PRINCIPAL_A1),
      otherAccountsOwnFlag: await read(ADMIN_A),
    },
    expected: {
      ...guard.expected,
      ownFlag: 'false',
      otherAccountsOwnFlag: 'true',
    },
  };
};

/** GET own profile: the handler reads the session's own row only, and writes none. */
export const proveSelfProfile: Prover = async (route) => {
  requireHandler(route, UsersController, 'getMyProfile');
  const guard = await sessionGuard(route);
  const profiles = table(
    [
      { id: PRINCIPAL_A1, tenant_id: TENANT_A },
      { id: ADMIN_A, tenant_id: TENANT_A },
    ],
    [],
  );
  const users = await fromModule(UsersService, { profiles }, [
    UsersProfileService,
    { provide: 'SUPABASE_CLIENT', useValue: {} },
  ]);
  const controller = await fromModule(UsersController, {}, [
    { provide: UsersService, useValue: users },
    { provide: SecurityService, useValue: {} },
  ]);
  const read = async (sub: string) =>
    String(
      ((await controller.getMyProfile({ sub })) as { id: string }).id === sub,
    );
  return {
    actual: {
      ...guard.actual,
      ownRow: await read(PRINCIPAL_A1),
      otherAccountsOwnRow: await read(ADMIN_A),
      rowsAfter: String(profiles.rows.length),
    },
    expected: {
      ...guard.expected,
      ownRow: 'true',
      otherAccountsOwnRow: 'true',
      rowsAfter: '2',
    },
  };
};

/** GET own capability projection: tenant and subject come from the session. */
export const proveSelfCapabilities: Prover = async (route) => {
  requireHandler(route, UxJourneysCapabilitiesController, 'project');
  const guard = await sessionGuard(route);
  const asked: string[] = [];
  const controller = await fromModule(UxJourneysCapabilitiesController, {}, [
    UxJourneysCapabilitiesService,
    {
      provide: UX_RELEASE_CATALOGUE,
      useValue: {
        current: (tenantId: string) => {
          asked.push(`profile:${tenantId}`);
          return Promise.resolve({ releaseState: 'ADMITTED', published: [] });
        },
      },
    },
    {
      provide: UX_OPERATION_GRANTS,
      useValue: {
        grantedOperations: (tenantId: string, userId: string) => {
          asked.push(`grants:${tenantId}:${userId}`);
          return Promise.resolve(new Set<string>());
        },
      },
    },
  ]);
  const read = async (extra: Extra = {}) => {
    asked.length = 0;
    await controller.project(
      { surface: 'portal' },
      sessionRequest(route, extra) as never,
    );
    return asked.join(' ');
  };
  const own = `profile:${TENANT_A} grants:${TENANT_A}:${PRINCIPAL_A1}`;
  const actual: Record<string, string> = { positive: await read() };
  for (const [name, extra] of Object.entries(NAMES_SIBLING))
    actual[name] = await read(extra);
  return {
    actual: { ...guard.actual, ...actual },
    expected: {
      ...guard.expected,
      positive: own,
      ...same(Object.keys(NAMES_SIBLING), own),
    },
  };
};
