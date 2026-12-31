/**
 * INV-TENANCY-099: the safety assignment list (feature 60 FR-023, the
 * school-named appointer inside the service) and the grade level write
 * (feature 30 FR-095, FR-097, a school grant behind the real RolesGuard).
 */
import { ClassesGradeLevelsController } from '../../classes/classes-grade-levels.controller';
import { ClassesGradeLevelsService } from '../../classes/classes-grade-levels.service';
import { CLASSES_WRITE_ROLES } from '../../classes/classes-policy.roles';
import { ClassesService } from '../../classes/classes.service';
import {
  PERSON,
  SCHOOL,
  SIBLING,
} from '../../approver-grants/approver-grants.spec-helper';
import { ConductSafetyAssignmentReadController } from '../../disciplinary/conduct/conduct-safety-assignment-read.controller';
import { ConductSafetyAssignmentReadModule } from '../../disciplinary/conduct/conduct-safety-assignment-read.module';
import { rolesHolding } from '../../auth/role-grants/first-school-role.catalogue';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  LEAF_A1,
  LEAF_A2,
  PRINCIPAL_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  answer,
  approverWorld,
  inModule,
  personRequest,
  type Nomination,
} from './G3.3.approver-kit.spec-helper';
import {
  fromModule,
  grantWorld,
  IMPERSONATED,
  liveSnapshotPrisma,
  outcome,
  requireGuard,
  requireHandler,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

/** The school's live nomination is the sole authority: no role, no capability. */
export const proveSafetyAssignmentList: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireHandler(route, ConductSafetyAssignmentReadController, 'list');

  const decide = async (
    state: Nomination,
    school = SCHOOL,
    impersonated = false,
  ) => {
    const w = approverWorld('conduct.safety_appointments', state);
    // Each school holds one row, so a dropped school predicate shows.
    Object.assign(w.db, {
      conduct_safety_assignments: table(
        [SCHOOL, SIBLING].map((organization_id, at) => ({
          id: `assignment-${at}`,
          tenant_id: w.db.organizations.rows[0].tenant_id,
          organization_id,
        })),
        [],
      ),
    });
    const req = {
      ...personRequest(route, PERSON, impersonated),
      params: { organizationId: school },
    };
    const module = await inModule(
      ConductSafetyAssignmentReadModule,
      /./,
      w.prisma,
      req,
    );
    const controller = await module.resolve(
      ConductSafetyAssignmentReadController,
    );
    const result = await answer(async () => {
      const page = (await Reflect.apply(route.handler, controller, [
        school,
        {},
        req,
      ])) as { data: { organization_id: string }[] };
      return `ADMIT:${page.data.map((r) => r.organization_id).join(',')}`;
    });
    await module.close();
    return result;
  };

  const actual = {
    positive: await decide('here'),
    siblingSchool: await decide('here', SIBLING),
    nominatedElsewhere: await decide('elsewhere'),
    foreignTenant: await decide('foreign'),
    unnamed: await decide('none'),
    impersonated: await decide('here', SCHOOL, true),
    afterRevocation: await decide('revoked'),
  };
  const noneNamed = '403 APPROVER_NOT_NAMED_YET';
  return {
    actual,
    expected: {
      positive: `ADMIT:${SCHOOL}`,
      siblingSchool: noneNamed,
      nominatedElsewhere: noneNamed,
      foreignTenant: noneNamed,
      unnamed: noneNamed,
      impersonated: '403 APPROVER_NOT_NAMED',
      afterRevocation: noneNamed,
    },
  };
};

/** A live school grant of the declared capability, at the school the body names. */
export const proveGradeLevelCreate: Prover = async (route) => {
  requireGuard(route, RolesGuard);
  requireHandler(route, ClassesGradeLevelsController, 'createGradeLevel');
  const role = rolesHolding('BP-ACADEMIC-LEVEL-001').find(
    (r) => r !== 'platform_operator',
  );
  if (!role) throw new Error(`${route.binding}: no school role holds it`);

  const world = (grantTenant: string, label?: string) => {
    const w = grantWorld();
    // A role-label world holds a user_roles row and no grant.
    const id = label ? '' : w.grant(grantTenant, LEAF_A1, role);
    const labels = label
      ? [
          {
            user_id: PRINCIPAL_A1,
            tenant_id: TENANT_A,
            role: label,
            organization_id: LEAF_A1,
          },
        ]
      : [];
    const written: Record<string, unknown>[] = [];
    const prisma = liveSnapshotPrisma(TENANT_A, {
      ...w.prisma,
      user_roles: table(labels, []),
      profiles: table(
        [{ id: PRINCIPAL_A1, tenant_id: TENANT_A, status: 'active' }],
        [],
      ),
      grade_levels: table(written, []),
    });
    return { w, id, prisma, written };
  };
  const decide = async (
    at: ReturnType<typeof world>,
    body: Record<string, unknown> = { organization_id: LEAF_A1 },
    extra: Extra = {},
  ) => {
    const guard = await fromModule(RolesGuard, at.prisma);
    const controller = await fromModule(
      ClassesGradeLevelsController,
      at.prisma,
      [ClassesService, ClassesGradeLevelsService],
    );
    const req = sessionRequest(route, { body, ...extra });
    const before = at.written.length;
    const result = await outcome(async () => {
      await guard.canActivate(routeContext(route, req));
      await Reflect.apply(route.handler, controller, [req, req.body]);
    });
    const made = at.written
      .slice(before)
      .map((r) => `${String(r.tenant_id)}/${String(r.organization_id)}`);
    return `${result} written=${made.join(',') || 'none'}`;
  };

  const live = world(TENANT_A);
  const actual: Record<string, string> = {
    positive: await decide(live),
    siblingSchool: await decide(live, { organization_id: LEAF_A2 }),
    noSchoolNamed: await decide(live, {}),
    foreignTenant: await decide(world(TENANT_B)),
    impersonated: await decide(
      live,
      { organization_id: LEAF_A1 },
      { user: IMPERSONATED.user },
    ),
  };
  actual.beforeRevocation = await decide(live);
  live.w.revoke(TENANT_A, live.id);
  actual.afterRevocation = await decide(live);
  // The older role-label door of the same route: its own school resolution.
  const label = world(TENANT_A, CLASSES_WRITE_ROLES[0]);
  actual.roleLabelHolder = await decide(label);
  actual.roleLabelSibling = await decide(label, { organization_id: LEAF_A2 });

  const admit = `ADMIT written=${TENANT_A}/${LEAF_A1}`;
  const refused = '403 written=none';
  return {
    actual,
    expected: {
      positive: admit,
      siblingSchool: refused,
      noSchoolNamed: refused,
      foreignTenant: refused,
      impersonated: refused,
      beforeRevocation: admit,
      afterRevocation: refused,
      roleLabelHolder: admit,
      roleLabelSibling: '404 written=none',
    },
  };
};
