import { Prisma } from '@prisma/client';
import type {
  TrialOpeningPort,
  TrialScope,
} from '../tenancy-lifecycle/trial-lifecycle.port';

type Connection = Pick<Prisma.TransactionClient, '$queryRaw'>;

/** The approved trial offer for one school, read on the school transaction.
 * No runtime implementation is bound: a commercial offer needs an author and a
 * different approver, and no authority for that has been given to sign-up.
 */
export type SignupTrialOffers = (
  connection: Connection,
) => TrialOpeningPort['policy'];
export const SIGNUP_TRIAL_OFFERS = Symbol('SIGNUP_TRIAL_OFFERS');

/** Tenant AND school predicated; identity comes from stored membership. */
export function signupVerifiedOwner(
  connection: Connection,
): TrialOpeningPort['verifiedOwner'] {
  return async (scope: TrialScope) => {
    const rows = await connection.$queryRaw<
      Array<{ subjectId: string; emailIdentity: string }>
    >`
      SELECT m.founder_subject AS "subjectId", lower(btrim(u.email)) AS "emailIdentity"
      FROM public.school_signup_memberships m
      JOIN public.schools s ON s.tenant_id = m.tenant_id AND s.organization_id = m.organization_id
      JOIN auth.users u ON u.id = m.founder_subject
      WHERE m.tenant_id = ${scope.tenantId}::uuid AND s.tenant_id = ${scope.tenantId}::uuid
        AND s.id = ${scope.schoolId}::uuid AND u.email_confirmed_at IS NOT NULL`;
    return rows.length === 1 ? rows[0] : null;
  };
}
