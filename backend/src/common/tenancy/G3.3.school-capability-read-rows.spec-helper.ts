/** INV-TENANCY-099: the named grant screen lists, decided inside the handler. */
import {
  ADMIN,
  FOREIGN,
  OTHER,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { ApproverPathSchoolGuard } from '../../approver-grants/approver-path-school.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { SchoolCapabilityReadsController } from '../../school-capability-grants/school-capability-reads.controller';
import { SchoolCapabilityReadsService } from '../../school-capability-grants/school-capability-reads.service';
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
}

interface SchoolWhere {
  tenant_id?: string;
  id?: string;
  AND?: SchoolWhere[];
}

export const proveSchoolCapabilityRead: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, ApproverPathSchoolGuard);
  requireHandler(
    route,
    SchoolCapabilityReadsController,
    'catalogue',
    'grants',
    'people',
  );
  // The catalogue page signs its next cursor with the server list-cursor key.
  process.env.ENCRYPTION_KEY ??= 'list-cursor-fixture-key-32-characters!!';
  const decide = async (attempt: Attempt = {}) => {
    const w = world();
    // The operational-school filter is read for its tenant and school only.
    Object.assign(w.db.organizations, {
      findFirst: ({ where }: { where: SchoolWhere }) => {
        const asked = where.AND?.[0] ?? where;
        return Promise.resolve(
          w.db.organizations.rows.find(
            (row) => row.tenant_id === asked.tenant_id && row.id === asked.id,
          ) ?? null,
        );
      },
    });
    if (attempt.revoked)
      w.db.access_grant_revocations.rows.push({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        grant_id: w.db.access_grants.rows[0].id,
      });
    const controller = await fromModule(SchoolCapabilityReadsController, w.db, [
      SchoolCapabilityReadsService,
    ]);
    const req = {
      user: {
        sub: ADMIN,
        tenant_id: attempt.tenant ?? TENANT,
        ...(attempt.impersonated ? { actorSub: OTHER } : {}),
      },
      headers: {},
    };
    return outcome(() =>
      Reflect.apply(route.handler, controller, [
        req,
        attempt.school ?? SCHOOL,
        {},
      ]),
    );
  };
  const cases: Record<string, Attempt> = {
    positive: {},
    siblingSchool: { school: SIBLING },
    foreignTenant: { tenant: FOREIGN },
    impersonated: { impersonated: true },
    afterRevocation: { revoked: true },
  };
  const actual: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases))
    actual[name] = await decide(attempt);
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      siblingSchool: '403',
      foreignTenant: `404 ${ErrorCode.ACCESS_GRANT_NOT_FOUND}`,
      impersonated: '403',
      afterRevocation: '403',
    },
  };
};
