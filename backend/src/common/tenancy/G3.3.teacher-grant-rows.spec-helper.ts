import type { CanActivate } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { StudentsListReadGuard } from '../../students/students-list-read.guard';
import type { PrismaService } from '../../prisma/prisma.service';
/** INV-TENANCY-099: a read a teacher's own live school grant also admits. */
import { AssessmentListReadGuard } from '../../assessments/assessments-list-read.guard';
import { TeacherGrantReadGuard } from '../../attendance/teacher-grant-read.guard';
import type { RoleCapability } from '../../auth/role-grants/first-school-role.catalogue';
import { rolesHolding } from '../../auth/role-grants/first-school-role.catalogue';
import { table } from '../../auth/role-grants/role-grants.spec-helper';
import { SCHOOL_CAPABILITY_KEY } from '../../auth/role-grants/school-capability.guard';
import {
  LEAF_A1,
  TENANT_A,
  TENANT_B,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  grantWorld,
  IMPERSONATED,
  liveSnapshotPrisma,
  NAMES_SIBLING,
  outcome,
  reflector,
  requireGuard,
  same,
  sessionRequest,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

/** The real additive read guard, for a caller who holds no role label. */
const proveGrantRead =
  (
    guardClass: new (
      reflector: Reflector,
      prisma: PrismaService,
    ) => CanActivate,
    published:
      | 'teacherGrantSchools'
      | 'assessmentsListGrantSchools'
      | 'studentsListGrantSchools',
  ): Prover =>
  async (route) => {
    requireGuard(route, guardClass);
    const capabilities =
      reflector.getAllAndOverride<RoleCapability[]>(SCHOOL_CAPABILITY_KEY, [
        route.handler,
        route.controller,
      ]) ?? [];
    const role = capabilities
      .flatMap((capability) => rolesHolding(capability))
      .find((name) => name !== 'platform_operator');
    if (!role) throw new Error(`${route.binding}: no school role holds it`);
    const decide = async (
      w: ReturnType<typeof grantWorld>,
      extra: Extra = {},
    ) => {
      const guard = await fromModule(
        guardClass,
        liveSnapshotPrisma(TENANT_A, {
          ...w.prisma,
          user_roles: table([], []),
        }),
      );
      const req = sessionRequest(route, extra) as ReturnType<
        typeof sessionRequest
      > &
        Partial<Record<typeof published, readonly string[]>>;
      return outcome(
        () => guard.canActivate(routeContext(route, req)),
        () => `ADMIT:${req[published]?.join(',')}`,
      );
    };
    const at = (tenant: string) => {
      const w = grantWorld();
      return { w, id: w.grant(tenant, LEAF_A1, role) };
    };
    const { w, id } = at(TENANT_A);
    const actual: Record<string, string> = { positive: await decide(w) };
    for (const [name, extra] of Object.entries(NAMES_SIBLING))
      actual[name] = await decide(w, extra);
    actual.foreignTenant = await decide(at(TENANT_B).w);
    actual.suppliedTenant = await decide(w, {
      headers: { 'x-tenant-id': TENANT_B },
    });
    actual.impersonated = await decide(w, IMPERSONATED);
    actual.beforeRevocation = await decide(w);
    w.revoke(TENANT_A, id);
    actual.afterRevocation = await decide(w);
    return {
      actual,
      expected: {
        positive: `ADMIT:${LEAF_A1}`,
        ...same(Object.keys(NAMES_SIBLING), '404'),
        foreignTenant: '403',
        suppliedTenant: '403',
        impersonated: '403',
        beforeRevocation: `ADMIT:${LEAF_A1}`,
        afterRevocation: '403',
      },
    };
  };

export const proveTeacherGrantRead = proveGrantRead(
  TeacherGrantReadGuard,
  'teacherGrantSchools',
);

export const proveAssessmentListRead = proveGrantRead(
  AssessmentListReadGuard,
  'assessmentsListGrantSchools',
);

export const proveStudentsListRead = proveGrantRead(
  StudentsListReadGuard,
  'studentsListGrantSchools',
);
