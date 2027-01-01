/** INV-TENANCY-099: the Grade Levels screen's routes (AS-GL1 to AS-GL4). */
import { AcademicGradeLevelSetupController } from '../../academic-grade-level-setup.controller';
import { AcademicGradeLevelsController } from '../../academic-grade-levels.controller';
import { GradeLevelsService } from '../../academic/grade-levels.service';
import { LIVE_CASCADE_CHILDREN } from '../../academic/live-cascade-children.helper';
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { ROLE_CAPABILITIES } from '../../auth/role-grants/first-school-role.catalogue';
import { SchoolCapabilityGuard } from '../../auth/role-grants/school-capability.guard';
import { RolesGuard } from '../../auth/roles.guard';
import type { PrismaService } from '../../prisma/prisma.service';
import { SecurityEventsController } from '../../security/security-events.controller';
import { SecurityService } from '../../security/security.service';
import {
  PRINCIPAL_A1,
  TENANT_A,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { LEVEL_HOLDER_DOOR } from '../school-holder-list-door';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  IMPERSONATED,
  liveSnapshotPrisma,
  NAMES_SIBLING,
  outcome,
  reflector,
  requireGuard,
  requireHandler,
  same,
  SESSION_ID,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';
import { sessionGuard } from './G3.3.self-rows.spec-helper';

const SUPPORT = {
  actorSub: 'support-1',
  impersonationSessionId: 'imp-1',
};

/** One school administrator's stored grant at SCHOOL, and no role label. */
function holderWorld(tenant_id: string = TENANT) {
  const w = grantWorld();
  w.db.$queryRaw = () =>
    Promise.resolve([
      {
        factor_id: 'f',
        elevated_at: new Date(),
        principal_epoch: 0,
        has_verified_factor: true,
      },
    ]);
  const held = w.grant({
    tenant_id,
    role: 'school_administrator',
    operations: [...ROLE_CAPABILITIES.school_administrator],
  });
  return { w, held };
}

const proveHolderDoor = async (
  route: Parameters<Prover>[0],
  guardType: typeof RolesGuard | typeof SchoolCapabilityGuard,
  refusedSibling: string,
) => {
  requireGuard(route, guardType);
  const decide = async (
    { w }: ReturnType<typeof holderWorld>,
    extra: Extra = {},
    user: object = {},
  ) => {
    const req = {
      method: 'GET',
      user: {
        sub: PERSON,
        tenant_id: TENANT,
        sessionId: SESSION_ID,
        ...user,
      },
      headers: {},
      params: {},
      query: {},
      body: {},
      ...extra,
    } as { organizationScope?: { organizationIds: string[] } };
    const guard = new guardType(reflector, w.db as unknown as PrismaService);
    return outcome(
      () => guard.canActivate(routeContext(route, req)),
      () => `ADMIT:${req.organizationScope?.organizationIds.join(',')}`,
    );
  };
  const sibling: Record<string, Extra> = {
    siblingQuery: { query: { organization_id: SIBLING } },
    siblingHeader: { headers: { 'x-school-id': SIBLING } },
  };
  const held = holderWorld();
  const actual: Record<string, string> = { positive: await decide(held) };
  for (const [name, extra] of Object.entries(sibling))
    actual[name] = await decide(held, extra);
  actual.foreignTenant = await decide(holderWorld(OTHER_TENANT));
  actual.impersonated = await decide(held, {}, SUPPORT);
  held.w.revoke(held.held);
  actual.afterRevocation = await decide(held);
  return {
    actual,
    expected: {
      positive: `ADMIT:${SCHOOL}`,
      ...same(Object.keys(sibling), refusedSibling),
      foreignTenant: '403',
      impersonated: '403',
      afterRevocation: '403',
    },
  };
};

/** GET grade-levels: the stored grant alone, through the level-holder door. */
export const proveLevelHolderRead: Prover = async (route) => {
  requireHandler(route, AcademicGradeLevelsController, 'findAllGradeLevels');
  if (Reflect.getMetadata(LEVEL_HOLDER_DOOR, route.handler) !== true)
    throw new Error('the route declares no level-holder door');
  return proveHolderDoor(route, RolesGuard, '404');
};

/** GET grade-level-schools: the capability guard over the stored grant. */
export const proveLevelSchoolsRead: Prover = async (route) => {
  requireHandler(route, AcademicGradeLevelSetupController, 'schools');
  return proveHolderDoor(route, SchoolCapabilityGuard, '404');
};

const LEVEL = '00000000-0000-4000-8000-00000000a111';

/**
 * Read, change and delete one level: still admitted by the role label (the
 * brief leaves them), so the row proves the school and tenant predicate the
 * real service applies after the real guard.
 */
export const proveLevelByIdLabel: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  requireHandler(
    route,
    AcademicGradeLevelsController,
    'findOneGradeLevel',
    'updateGradeLevel',
    'removeGradeLevel',
  );
  const decide = async (
    level: { tenant_id?: string; organization_id?: string },
    labelled = true,
  ) => {
    const record = {
      id: LEVEL,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      source_record: null,
      ...level,
    };
    const rows = table([record], []);
    const matched = async (where: { where?: Record<string, unknown> }) => ({
      count: (await rows.findFirst(where)) ? 1 : 0,
    });
    const levels = {
      ...rows,
      updateMany: jest.fn(matched),
      deleteMany: jest.fn(matched),
    };
    const childless = { count: () => Promise.resolve(0) };
    const db: Record<string, unknown> = liveSnapshotPrisma(TENANT, {
      user_roles: table(
        labelled
          ? [
              {
                user_id: PERSON,
                tenant_id: TENANT,
                role: 'admin',
                organization_id: SCHOOL,
              },
            ]
          : [],
        [],
      ),
      grade_levels: levels,
      classes: childless,
      courses: childless,
      fee_structures: childless,
      subjects: childless,
      $executeRaw: () => Promise.resolve(0),
    });
    db.$transaction = (run: (tx: unknown) => unknown) => run(db);
    const service = new GradeLevelsService(db as unknown as PrismaService);
    const controller = new AcademicGradeLevelsController(service);
    const req = {
      method: route.binding.split(' ')[0],
      user: { sub: PERSON, tenant_id: TENANT, sessionId: SESSION_ID },
      headers: {},
      params: { id: LEVEL },
      query: {},
      body: {},
    };
    const guard = await fromModule(RolesGuard, db);
    return outcome(async () => {
      await guard.canActivate(routeContext(route, req));
      // After the guard: the delete locks the row and finds no live child.
      db.$queryRaw = (...sql: unknown[]) =>
        Promise.resolve(
          JSON.stringify(sql).includes('FOR UPDATE')
            ? [{ id: LEVEL }]
            : LIVE_CASCADE_CHILDREN.grade_levels.map((child) => ({
                child_table: child.table,
                fk_column: child.fkColumn,
                total: 0,
                in_tenant: 0,
              })),
        );
      const args =
        route.handler.name === 'updateGradeLevel'
          ? [LEVEL, { name: 'Renamed' }, req]
          : [LEVEL, req];
      await Reflect.apply(route.handler, controller, args);
    });
  };
  return {
    actual: {
      positive: await decide({}),
      siblingSchool: await decide({ organization_id: SIBLING }),
      foreignTenant: await decide({ tenant_id: OTHER_TENANT }),
      afterRevocation: await decide({}, false),
    },
    expected: {
      positive: 'ADMIT',
      siblingSchool: '404',
      foreignTenant: '404',
      afterRevocation: '403',
    },
  };
};

/** POST security/events: the row is filed under the session's own person. */
export const proveClientSecurityEvent: Prover = async (route) => {
  requireHandler(route, SecurityEventsController, 'logEvent');
  const guard = await sessionGuard(route);
  const written: string[] = [];
  const service = {
    logSecurityEvent: (row: { tenant_id: string; user_id: string }) => {
      written.push(`${row.tenant_id}:${row.user_id}`);
      return Promise.resolve({});
    },
  } as unknown as SecurityService;
  const controller = new SecurityEventsController(service);
  const write = async (extra: Extra = {}) => {
    written.length = 0;
    await controller.logEvent(
      { event_type: 'screen.opened' } as never,
      sessionRequest(route, extra) as never,
    );
    return written.join(' ');
  };
  const own = `${TENANT_A}:${PRINCIPAL_A1}`;
  const actual: Record<string, string> = { positive: await write() };
  for (const [name, extra] of Object.entries(NAMES_SIBLING))
    actual[name] = await write(extra);
  actual.impersonatedSubject = await write(IMPERSONATED);
  return {
    actual: { ...guard.actual, ...actual },
    expected: {
      ...guard.expected,
      positive: own,
      ...same(Object.keys(NAMES_SIBLING), own),
      impersonatedSubject: own,
    },
  };
};

/** POST grade-levels: the capability guard at the school the body names. */
export const proveLevelCreateDoor: Prover = async (route) => {
  requireGuard(route, SchoolCapabilityGuard);
  requireHandler(route, AcademicGradeLevelSetupController, 'create');
  const decide = async (
    { w }: ReturnType<typeof holderWorld>,
    organization_id: string = SCHOOL,
    user: object = {},
  ) => {
    const req = {
      method: 'POST',
      user: {
        sub: PERSON,
        tenant_id: TENANT,
        sessionId: SESSION_ID,
        ...user,
      },
      headers: {},
      params: {},
      query: {},
      body: { organization_id },
    };
    const guard = new SchoolCapabilityGuard(
      reflector,
      w.db as unknown as PrismaService,
    );
    return outcome(() => guard.canActivate(routeContext(route, req)));
  };
  const held = holderWorld();
  const actual: Record<string, string> = {
    positive: await decide(held),
    siblingSchool: await decide(held, SIBLING),
    foreignTenant: await decide(holderWorld(OTHER_TENANT)),
    impersonated: await decide(held, SCHOOL, SUPPORT),
  };
  held.w.revoke(held.held);
  actual.afterRevocation = await decide(held);
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      siblingSchool: '404',
      foreignTenant: '403',
      impersonated: '403',
      afterRevocation: '403',
    },
  };
};
