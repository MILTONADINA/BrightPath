/**
 * INV-TENANCY-099: the feature 17 employment record routes, decided by the
 * school's stored grant (ledger BM-242).
 * Review file: no accepted review on file
 * supervisor ruling 2026-12-23, owner confirms before main
 */
import { randomUUID } from 'node:crypto';
import { Reflector } from '@nestjs/core';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  CHOICES_CAPABILITY,
  EmploymentAdmissionGuard,
  EmploymentCapabilityGuard,
  EMPLOYMENT_OPERATION_KEY,
  type EmploymentOperationMeta,
  PARTITION_CAPABILITY,
  PARTITION_WRITE_CAPABILITY,
} from '../../staff/employment-relationships-capability.guard';
import {
  EMPLOYMENT_WITHHELD_OPERATIONS,
  partitionReadCapability,
  partitionWriteCapability,
} from '../capabilities/employment-relationships.capabilities';
import { routeContext } from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  outcome,
  requireGuard,
  type Prover,
} from './G3.3.row-kit.spec-helper';

interface Attempt {
  tenant?: string;
  grantAt?: string | null;
  labelOnly?: boolean;
  impersonated?: boolean;
  revoked?: boolean;
  restricted?: boolean;
}

export const proveEmploymentRecord: Prover = async (route) => {
  requireGuard(route, EmploymentAdmissionGuard);
  requireGuard(route, SupabaseGuard);
  requireGuard(route, EmploymentCapabilityGuard);
  const meta = new Reflector().get<EmploymentOperationMeta>(
    EMPLOYMENT_OPERATION_KEY,
    route.handler,
  );
  const capability =
    meta.capability === PARTITION_CAPABILITY
      ? partitionReadCapability('contact')
      : meta.capability === PARTITION_WRITE_CAPABILITY
        ? partitionWriteCapability('contact')
        : // The staff picker serves several grants; the read grant drives it
          // here, the write and linking grants in employment-ruled-acts.spec.ts.
          meta.capability === CHOICES_CAPABILITY
          ? 'hr.employment.read'
          : meta.capability;
  const decide = async (attempt: Attempt = {}) => {
    const world = grantWorld();
    const at = attempt.grantAt === undefined ? SCHOOL : attempt.grantAt;
    if (at) {
      const grant = world.named(capability, { organization_id: at });
      if (attempt.revoked) world.revoke(grant);
    }
    if (attempt.labelOnly)
      world.grant({ role: 'school_administrator', operations: [] });
    const request = {
      params: { partition: 'contact' },
      user: {
        sub: PERSON,
        tenant_id: attempt.tenant ?? TENANT,
        sessionId: randomUUID(),
        ...(attempt.impersonated ? { actorSub: randomUUID() } : {}),
      },
      organizationScope: undefined as { organizationIds: string[] } | undefined,
    };
    attachSnapshot(request, {
      kind: 'request',
      subjectId: PERSON,
      mfa: { sessionProven: true },
    } as unknown as Parameters<typeof attachSnapshot>[1]);
    const admission = await fromModule(EmploymentAdmissionGuard, world.db);
    const guard = await fromModule(EmploymentCapabilityGuard, world.db);
    // The release gate refuses everything while restricted; one case shows
    // that and the others prove the stored grant behind it.
    admission.restricted = () => attempt.restricted === true;
    const answer = await outcome(async () => {
      admission.canActivate(routeContext(route, request));
      await guard.canActivate(routeContext(route, request));
    });
    const schools = request.organizationScope?.organizationIds ?? [];
    return answer === 'ADMIT' ? `ADMIT ${schools.join(',')}` : answer;
  };
  const cases: Record<string, Attempt> = {
    positive: {},
    // A grant at a school the person has no other standing in admits nothing.
    siblingSchool: { grantAt: SIBLING },
    noGrant: { grantAt: null },
    labelOnly: { grantAt: null, labelOnly: true },
    foreignTenant: { tenant: OTHER_TENANT },
    impersonated: { impersonated: true },
    afterRevocation: { revoked: true },
    restrictedRuntime: { restricted: true },
  };
  const actual: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases))
    actual[name] = await decide(attempt);
  const refusals = [
    'noGrant',
    'labelOnly',
    'foreignTenant',
    'impersonated',
    'afterRevocation',
  ];
  const withheld = EMPLOYMENT_WITHHELD_OPERATIONS.has(meta.operation);
  const refused = withheld ? '404' : '403';
  return {
    actual,
    expected: {
      positive: withheld ? refused : `ADMIT ${SCHOOL}`,
      siblingSchool: refused,
      ...Object.fromEntries(refusals.map((name) => [name, refused])),
      restrictedRuntime: '404',
    },
  };
};
