/** INV-TENANCY-099: school custom reports (feature 52 FR-023). */
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { CustomReportReaderGuard } from '../../reports/custom/reader.guard';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import { outcome, requireGuard, type Prover } from './G3.3.row-kit.spec-helper';

interface Caller {
  sub?: string;
  school?: string;
  grantTenant?: string;
  support?: boolean;
  revoked?: boolean;
}

export const proveCustomReport: Prover = async (route) => {
  requireGuard(route, CustomReportReaderGuard);
  const decide = (caller: Caller) => {
    const world = grantWorld();
    const named = world.named('department.read', {
      tenant_id: caller.grantTenant ?? TENANT,
    });
    if (caller.revoked) world.revoke(named);
    const user = {
      sub: caller.sub ?? PERSON,
      tenant_id: TENANT,
      ...(caller.support ? { actorSub: 'support-1' } : {}),
    };
    const req = { user };
    attachSnapshot(req, {
      kind: 'request',
      subjectId: user.sub,
      principalTenantId: TENANT,
      leafSchoolId: caller.school ?? SCHOOL,
    } as never);
    const guard = new CustomReportReaderGuard(
      world.db as unknown as PrismaService,
    );
    return outcome(
      () => guard.canActivate(routeContext(route, req)),
      () => 'ADMIT',
    );
  };
  const callers: Record<string, Caller> = {
    positive: {},
    unnamed: { sub: '90000000-0000-4000-8000-000000000009' },
    siblingSchool: { school: SIBLING },
    foreignTenant: { grantTenant: OTHER_TENANT },
    impersonated: { support: true },
    afterRevocation: { revoked: true },
  };
  const actual: Record<string, string> = {};
  for (const [name, caller] of Object.entries(callers))
    actual[name] = await decide(caller);
  const expected = Object.fromEntries(
    Object.keys(callers).map((name) => [
      name,
      name === 'positive' ? 'ADMIT' : '403',
    ]),
  );
  return { actual, expected };
};
