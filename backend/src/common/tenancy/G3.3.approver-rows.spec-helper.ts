/** INV-TENANCY-099: the approver naming rows, decided inside the handler. */
import { randomUUID } from 'node:crypto';
import { ApproverGrantsService } from '../../approver-grants/approver-grants.service';
import {
  ADMIN,
  END,
  FAMILY,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { ApproverNominationsController } from '../../approver-grants/approver-nominations.controller';
import { ApproverNominationsService } from '../../approver-grants/approver-nominations.service';
import { ApproverPathSchoolGuard } from '../../approver-grants/approver-path-school.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ErrorCode } from '../errors/error-codes';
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
  own?: boolean;
}

export const proveApproverNomination: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, ApproverPathSchoolGuard);
  requireHandler(
    route,
    ApproverNominationsController,
    'list',
    'name',
    'withdraw',
  );
  const method = route.handler.name;
  const decide = async (attempt: Attempt = {}) => {
    const w = world();
    Object.assign(w.db, {
      session_reauth_proofs: {
        findFirst: () =>
          Promise.resolve({
            authenticated_at: new Date(),
            method: 'password',
          }),
      },
    });
    const adminGrant = w.db.access_grants.rows[0];
    const school = attempt.school ?? SCHOOL;
    // At another school the target is made valid there (the person belongs to
    // it, the nomination sits in it), so only the issuer's own school check is
    // left to refuse; without that check the sibling case is admitted.
    if (school !== SCHOOL)
      w.db.user_roles.rows.push({
        id: randomUUID(),
        user_id: PERSON,
        tenant_id: TENANT,
        organization_id: school,
      });
    const nomination =
      method === 'withdraw'
        ? w.nominated({
            organization_id: school,
            ...(attempt.own ? { principal_id: ADMIN, granted_by: OTHER } : {}),
          })
        : null;
    if (attempt.revoked)
      w.db.access_grant_revocations.rows.push({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        grant_id: adminGrant.id,
      });
    const before = {
      grants: w.db.access_grants.rows.length,
      revocations: w.db.access_grant_revocations.rows.length,
    };
    const controller = await fromModule(ApproverNominationsController, w.db, [
      ApproverNominationsService,
      ApproverGrantsService,
    ]);
    const req = {
      user: {
        sub: ADMIN,
        tenant_id: attempt.tenant ?? TENANT,
        sessionId: randomUUID(),
        ...(attempt.impersonated ? { actorSub: OTHER } : {}),
      },
      headers: {},
    } as never;
    const answer = await outcome(() => {
      if (method === 'list') return controller.list(req, school, {});
      if (method === 'name')
        return controller.name(req, school, {
          family: FAMILY,
          person_id: attempt.own ? ADMIN : PERSON,
          intent_id: randomUUID(),
          effective_to: END.toISOString(),
          reason: 'School appointment recorded',
        });
      return controller.withdraw(req, school, String(nomination?.id), {
        family: FAMILY,
        intent_id: randomUUID(),
        reason: 'Appointment ended',
      });
    });
    const effects =
      w.db.access_grants.rows.length -
      before.grants +
      (w.db.access_grant_revocations.rows.length - before.revocations);
    return `${answer} effects=${effects}`;
  };
  const writes = method !== 'list';
  const cases: Record<string, Attempt> = {
    positive: {},
    siblingSchool: { school: SIBLING },
    foreignTenant: { tenant: FOREIGN },
    impersonated: { impersonated: true },
    afterRevocation: { revoked: true },
    ...(writes ? { ownNomination: { own: true } } : {}),
  };
  const actual: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases))
    actual[name] = await decide(attempt);
  return {
    actual,
    expected: {
      positive: `ADMIT effects=${writes ? 1 : 0}`,
      siblingSchool: '403 effects=0',
      foreignTenant: `404 ${ErrorCode.ACCESS_GRANT_NOT_FOUND} effects=0`,
      impersonated: '403 effects=0',
      afterRevocation: '403 effects=0',
      ...(writes ? { ownNomination: '403 effects=0' } : {}),
    },
  };
};
