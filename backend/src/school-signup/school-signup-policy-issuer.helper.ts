import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { grantSignupFounder } from './school-signup-grant.helper';
import type {
  SignupFounderIssuerPort,
  SignupScope,
} from './school-signup.ports';

/** The policy is an issuer identity, NOT an auth.users row or operator session.
 * Deferred database checks require the matching school commit in this transaction.
 * The legacy role/invitation issuer and its separation rules remain unchanged.
 */
export class PolicySignupFounderIssuer implements SignupFounderIssuerPort<Prisma.TransactionClient> {
  async issue(
    tx: Prisma.TransactionClient,
    scope: SignupScope,
    subject: string,
  ): Promise<string> {
    const rows = await tx.$queryRaw<Array<{ id: string; version: number }>>`
      SELECT p.id,p.version FROM public.school_signup_policy_versions p
      WHERE p.effective_from <= transaction_timestamp()
        AND EXISTS (SELECT 1 FROM public.schools s JOIN public.tenants t ON t.id=s.tenant_id
          JOIN public.school_signup_memberships m ON m.tenant_id=t.id AND m.organization_id=s.organization_id
          JOIN public.self_signup_registrations r ON r.subject_id=m.founder_subject
          JOIN auth.users u ON u.id=r.subject_id AND lower(btrim(u.email))=r.email
          WHERE s.tenant_id=${scope.tenantId}::uuid AND s.id=${scope.schoolId}::uuid
            AND s.organization_id=${scope.organizationId}::uuid AND m.founder_subject=${subject}::uuid
            AND r.state='confirmed' AND r.verified_at IS NOT NULL AND u.email_confirmed_at IS NOT NULL
            AND s.xmin::text=pg_current_xact_id()::text AND t.xmin::text=pg_current_xact_id()::text)
        AND NOT EXISTS (SELECT 1 FROM public.access_grants g WHERE g.tenant_id=${scope.tenantId}::uuid
          AND g.organization_id=${scope.organizationId}::uuid AND g.role='school_administrator')
      ORDER BY p.effective_from DESC,p.version DESC LIMIT 1`;
    if (!rows[0] || rows[0].id === subject) {
      throw new ForbiddenException('SCHOOL_SIGNUP_POLICY_ISSUER_REFUSED');
    }
    const policy = rows[0];
    const grantId = await grantSignupFounder(
      tx,
      scope,
      subject,
      policy.id,
      true,
    );
    await tx.$executeRaw`INSERT INTO public.school_signup_founder_authorizations
      (tenant_id,school_id,organization_id,signup_id,founder_subject,policy_version,policy_id,grant_id)
      VALUES (${scope.tenantId}::uuid,${scope.schoolId}::uuid,${scope.organizationId}::uuid,
        ${scope.signupId}::uuid,${subject}::uuid,${policy.version},${policy.id}::uuid,${grantId}::uuid)`;
    return grantId;
  }
}
