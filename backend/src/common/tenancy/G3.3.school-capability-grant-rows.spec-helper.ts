/** INV-TENANCY-099: the capability grant rows, decided inside the handler. */
import { randomUUID } from 'node:crypto';
import {
  ADMIN,
  END,
  FOREIGN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import { ApproverPathSchoolGuard } from '../../approver-grants/approver-path-school.guard';
import * as intake from '../../auth/bff-request-intake.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { WEB_CEREMONIES_RUNTIME } from '../../auth/web-ceremonies/web-ceremonies.token';
import { SchoolCapabilityGrantsController } from '../../school-capability-grants/school-capability-grants.controller';
import { SchoolCapabilityGrantsService } from '../../school-capability-grants/school-capability-grants.service';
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

interface SchoolWhere {
  tenant_id?: string;
  id?: string;
  AND?: SchoolWhere[];
}

export const proveSchoolCapabilityGrant: Prover = async (route) => {
  requireGuard(route, SupabaseGuard);
  requireGuard(route, ApproverPathSchoolGuard);
  requireHandler(route, SchoolCapabilityGrantsController, 'grant', 'withdraw');
  const method = route.handler.name;
  const decide = async (attempt: Attempt = {}) => {
    const w = world();
    const school = attempt.school ?? SCHOOL;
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
    // The answer is read back by id; the world models findFirst only.
    Object.assign(w.db.access_grants, {
      findFirstOrThrow: w.db.access_grants.findFirst,
    });
    // The web session's role-grant step-up, not yet used elsewhere. Asked
    // under any other id, the provider's included, it is not there.
    const webSession = randomUUID();
    Object.assign(w.db, {
      session_elevations: {
        findFirst: ({ where }: { where: { session_id?: string } }) =>
          Promise.resolve(
            where.session_id === webSession ? { id: 'step-up' } : null,
          ),
      },
    });
    Object.assign(w.db.audit_logs, {
      findFirst: () => Promise.resolve(null),
    });
    const adminGrant = w.db.access_grants.rows[0];
    // The grantee is staff of the named school, so at another school only the
    // issuer's own school check is left to refuse.
    w.seed({
      principal_id: PERSON,
      role: 'teacher',
      organization_id: school,
      grant_key: 'staff-key',
    });
    const held =
      method === 'withdraw'
        ? w.seed({
            organization_id: school,
            role: null,
            principal_id: attempt.own ? ADMIN : PERSON,
            granted_by: attempt.own ? OTHER : ADMIN,
            operations: ['department.read'],
            effective_to: END,
            grant_key: 'capability-key',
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
    const tenant = attempt.tenant ?? TENANT;
    const controller = await fromModule(
      SchoolCapabilityGrantsController,
      w.db,
      [
        SchoolCapabilityGrantsService,
        {
          provide: WEB_CEREMONIES_RUNTIME,
          useValue: {
            context: {
              policy: { sessionHandle: () => 'handle' },
              store: {
                load: () =>
                  Promise.resolve({
                    binding: {
                      userId: ADMIN,
                      tenantId: tenant,
                      sessionId: webSession,
                      generation: 1,
                    },
                  }),
              },
              crypto: { digestHandle: () => 'digest' },
            },
          },
        },
      ],
    );
    const req = {
      user: {
        sub: ADMIN,
        userId: ADMIN,
        tenant_id: tenant,
        sessionId: randomUUID(),
        ...(attempt.impersonated ? { actorSub: OTHER } : {}),
      },
      headers: {},
    };
    const args =
      method === 'grant'
        ? [
            req,
            school,
            {
              intent_id: randomUUID(),
              capability: 'department.read',
              person_id: attempt.own ? ADMIN : PERSON,
              effective_to: END.toISOString(),
              reason: 'School appointment recorded',
            },
          ]
        : [
            req,
            school,
            String(held?.id),
            { intent_id: randomUUID(), reason: 'Appointment ended' },
          ];
    // A browser session, restored after the call: other rows prove Bearer.
    const browser = jest
      .spyOn(intake, 'hasValidatedBffPrincipal')
      .mockReturnValue(true);
    const answer = await outcome(() =>
      Reflect.apply(route.handler, controller, args),
    ).finally(() => browser.mockRestore());
    const effects =
      w.db.access_grants.rows.length -
      before.grants +
      (w.db.access_grant_revocations.rows.length - before.revocations);
    return `${answer} effects=${effects}`;
  };
  const cases: Record<string, Attempt> = {
    positive: {},
    siblingSchool: { school: SIBLING },
    foreignTenant: { tenant: FOREIGN },
    impersonated: { impersonated: true },
    afterRevocation: { revoked: true },
    ownGrant: { own: true },
  };
  const actual: Record<string, string> = {};
  for (const [name, attempt] of Object.entries(cases))
    actual[name] = await decide(attempt);
  return {
    actual,
    expected: {
      positive: 'ADMIT effects=1',
      siblingSchool: '403 effects=0',
      foreignTenant: `404 ${ErrorCode.ACCESS_GRANT_NOT_FOUND} effects=0`,
      impersonated: '403 effects=0',
      afterRevocation: '403 effects=0',
      ownGrant: '403 effects=0',
    },
  };
};
