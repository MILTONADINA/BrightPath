import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { ROLE_CAPABILITIES } from '../auth/role-grants/first-school-role.catalogue';
import {
  lifecycleRequestDigest,
  writeLifecycleAudit,
} from '../tenancy-lifecycle/tenancy-lifecycle-intent.helper';
import { ensureAcceptedInviteeMirror } from '../identity/identity-invitation-accept-user-mirror.helper';
import {
  FOUNDER_SETUP_CAPABILITIES,
  issueFounderSetupGrants,
} from './school-signup-setup-grants.helper';
import type { SignupScope } from './school-signup.ports';

/** Separate founder authority: NEVER widen writeRoleGrant's operator/invitation rules. */
export async function grantSignupFounder(
  tx: Prisma.TransactionClient,
  scope: SignupScope,
  subject: string,
  grantorSubject: string,
  requireMfa = false,
): Promise<string> {
  if (!grantorSubject || grantorSubject === subject) {
    throw new ForbiddenException('SCHOOL_SIGNUP_GRANT_AUTHORITY_REQUIRED');
  }
  const digest = lifecycleRequestDigest('school.signup.founder', {
    ...scope,
    subject,
  });
  const [{ now }] = await tx.$queryRaw<
    Array<{ now: Date }>
  >`SELECT transaction_timestamp() AS now`;
  const grant = await tx.access_grants.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      principal_id: subject,
      scope_kind: 'SCHOOL',
      role: 'school_administrator',
      operations: [...ROLE_CAPABILITIES.school_administrator],
      purposes: [],
      forbidden_purposes: [],
      delegable: false,
      mfa_condition: requireMfa ? 'REQUIRED' : 'NONE',
      effective_from: now,
      effective_to: null,
      status: 'ACTIVE',
      version: 1,
      parent_grant_id: null,
      granted_by: grantorSubject,
      intent_id: scope.signupId,
      request_digest: digest,
      grant_key: digest,
    },
    select: { id: true },
  });
  await tx.access_grant_events.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      grant_id: grant.id,
      kind: 'ISSUED',
      from_version: null,
      to_version: 1,
      effective_at: now,
      actor_id: grantorSubject,
      intent_id: scope.signupId,
      request_digest: digest,
      reason: 'verified-founder',
    },
  });
  await issueFounderSetupGrants(tx, {
    scope,
    founder: subject,
    issuer: grantorSubject,
    now,
  });
  const actor = await ensureAcceptedInviteeMirror(tx, subject, scope.tenantId);
  await writeLifecycleAudit(tx, {
    tenantId: scope.tenantId,
    actorUserId: actor,
    action: 'school.signup.founder_granted',
    resourceType: 'access_grant',
    resourceId: grant.id,
    changes: {
      organization_id: scope.organizationId,
      signup_id: scope.signupId,
      setup_grants: [...FOUNDER_SETUP_CAPABILITIES],
    },
  });
  return grant.id;
}
