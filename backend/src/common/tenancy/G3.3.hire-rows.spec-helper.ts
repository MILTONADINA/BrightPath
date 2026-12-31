/** INV-TENANCY-099: the two hire rows (feature 17 D17-HIRE), decided by their guard. */
import { randomUUID } from 'node:crypto';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { HiringAdministratorGuard } from '../../staff/hire/hire-existing-member.authority';
import { HireExistingMemberController } from '../../staff/hire/hire-existing-member.controller';
import { HireExistingMemberService } from '../../staff/hire/hire-existing-member.service';
import {
  ADMIN,
  hireWorld,
  MEMBER,
  OTHER_TENANT,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../staff/hire/hire-world.spec-helper';
import {
  fromModule,
  outcome,
  requireGuard,
  requireHandler,
  type Prover,
} from './G3.3.row-kit.spec-helper';

interface Attempt {
  tenant?: string;
  school?: string;
  impersonated?: boolean;
  revoked?: boolean;
}

export const proveHireExistingMember: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, HiringAdministratorGuard);
  requireHandler(route, HireExistingMemberController, 'candidates', 'hire');
  const writes = route.handler.name === 'hire';
  const decide = async (attempt: Attempt = {}) => {
    const w = hireWorld();
    if (attempt.revoked)
      w.tables.access_grant_revocations.rows.push({
        tenant_id: TENANT,
        grant_id: w.tables.access_grants.rows[0].id,
      });
    const controller = await fromModule(HireExistingMemberController, w.db, [
      HireExistingMemberService,
    ]);
    const guard = await fromModule(HiringAdministratorGuard, w.db);
    const request = {
      params: { organizationId: attempt.school ?? SCHOOL },
      user: {
        sub: ADMIN,
        tenant_id: attempt.tenant ?? TENANT,
        sessionId: randomUUID(),
        ...(attempt.impersonated ? { actorSub: MEMBER } : {}),
      },
    };
    attachSnapshot(request, { assurance: 'aal2' } as Parameters<
      typeof attachSnapshot
    >[1]);
    const before = w.tables.staff.rows.length;
    const answer = await outcome(async () => {
      await guard.canActivate({
        switchToHttp: () => ({ getRequest: () => request }),
      } as Parameters<typeof guard.canActivate>[0]);
      return writes
        ? controller.hire(request, { userId: MEMBER })
        : controller.candidates(request, {});
    });
    return `${answer} effects=${w.tables.staff.rows.length - before}`;
  };
  const cases: Record<string, Attempt> = {
    positive: {},
    siblingSchool: { school: SIBLING },
    foreignTenant: { tenant: OTHER_TENANT },
    impersonated: { impersonated: true },
    afterRevocation: { revoked: true },
  };
  const actual: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases))
    actual[name] = await decide(attempt);
  return {
    actual,
    expected: {
      positive: `ADMIT effects=${writes ? 1 : 0}`,
      siblingSchool: '403 effects=0',
      foreignTenant: '403 effects=0',
      impersonated: '403 effects=0',
      afterRevocation: '403 effects=0',
    },
  };
};
