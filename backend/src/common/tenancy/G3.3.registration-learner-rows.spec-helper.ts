/**
 * INV-TENANCY-099 / feature 88 FR-027: a learner acts only on the record their
 * account is named on, at the school that published the offerings. No accepted
 * review on file; ledger BM-402.
 */
import {
  grantWorld,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { TertiaryRegistrationLearnerController } from '../../university/tertiary-registration-learner.controller';
import {
  UniversityRegistrationGrantGate,
  type RegistrationGrantClient,
} from '../../university/university-registration-grant.helper';
import {
  outcome,
  requireHandler,
  SESSION_ID,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const LEARNER = 'b0000000-0000-4000-8000-00000000000b';

export const proveRegistrationLearner: Prover = async (route) => {
  requireHandler(
    route,
    TertiaryRegistrationLearnerController,
    'evaluate',
    'submit',
    'withdraw',
  );
  let linked = true;
  let proven = true;
  const w = grantWorld();
  const db = {
    ...w.db,
    students: {
      findFirst: ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          linked &&
            where.id === LEARNER &&
            where.tenant_id === TENANT &&
            where.profile_id === PERSON
            ? { id: LEARNER }
            : null,
        ),
    },
    tertiary_offering_publications: {
      findMany: ({ where }: { where: { organization_id: string } }) =>
        Promise.resolve(
          where.organization_id === SCHOOL ? [{ offering_id: 'o' }] : [],
        ),
    },
    $queryRaw: () =>
      Promise.resolve(
        proven
          ? [
              {
                factor_id: 'f',
                elevated_at: new Date(),
                principal_epoch: 0,
                has_verified_factor: true,
              },
            ]
          : [],
      ),
  } as unknown as RegistrationGrantClient;
  const gate = new UniversityRegistrationGrantGate();
  const decide = (
    over: {
      tenantId?: string;
      userId?: string;
      school?: string;
      impersonated?: boolean;
    } = {},
  ) =>
    outcome(() =>
      gate.admit(
        db,
        {
          tenantId: over.tenantId ?? TENANT,
          userId: over.userId ?? PERSON,
          sessionId: SESSION_ID,
          impersonated: over.impersonated,
        },
        {
          path: 'learner',
          studentId: LEARNER,
          organizationId: over.school ?? SCHOOL,
          capability: 'TERTIARY_REGISTRATION_SUBMIT',
          offeringIds: ['o'],
        },
      ),
    );
  const actual: Record<string, string> = {
    positive: await decide(),
    sibling: await decide({ school: SIBLING }),
    foreignTenant: await decide({ tenantId: OTHER_TENANT }),
    other: await decide({ userId: LEARNER }),
    impersonated: await decide({ impersonated: true }),
  };
  proven = false;
  actual.noSecondFactor = await decide();
  proven = true;
  linked = false;
  actual.afterUnlink = await decide();
  return {
    actual,
    expected: {
      positive: 'ADMIT',
      sibling: '422',
      foreignTenant: '403',
      other: '403',
      impersonated: '403',
      noSecondFactor: '403 SECURITY.STEP_UP.REQUIRED',
      afterUnlink: '403',
    },
  };
};
