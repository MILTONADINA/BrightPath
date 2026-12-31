/**
 * Feature 30, "Founder set-up grants": one named grant for each set-up act of a
 * CLOSED list, written in the school-creating transaction. PROVISIONAL.
 * Migration 20261230012400 holds the same list for the database guard and the
 * back-fill of existing schools.
 */
import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { lifecycleRequestDigest } from '../tenancy-lifecycle/tenancy-lifecycle-intent.helper';
import type { SignupScope } from './school-signup.ports';

export const FOUNDER_SETUP_CAPABILITIES = [
  'BP-ACADEMIC-LEVEL-001',
  'BP-ACADEMIC-CALENDAR-001',
  'BP-ACADEMIC-COHORT-001',
  'BP-INVITATION-ISSUE-001',
] as const;

/** One intent per grant: (tenant, intent) is unique in the grant store. */
function intentOf(signupId: string, capability: string): string {
  const hex = createHash('sha256')
    .update(`${signupId}:${capability}`)
    .digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export async function issueFounderSetupGrants(
  tx: Prisma.TransactionClient,
  input: {
    scope: SignupScope;
    founder: string;
    /** The platform sign-up service's identity, never the founder. */
    issuer: string;
    now: Date;
  },
): Promise<void> {
  const { scope, founder, issuer, now } = input;
  for (const capability of FOUNDER_SETUP_CAPABILITIES) {
    const digest = lifecycleRequestDigest('school.signup.founder_setup', {
      ...scope,
      subject: founder,
      capability,
    });
    const intentId = intentOf(scope.signupId, capability);
    const grant = await tx.access_grants.create({
      data: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        principal_id: founder,
        scope_kind: 'SCHOOL',
        role: null,
        operations: [capability],
        purposes: [],
        forbidden_purposes: [],
        delegable: false,
        mfa_condition: 'NONE',
        effective_from: now,
        effective_to: null,
        status: 'ACTIVE',
        version: 1,
        parent_grant_id: null,
        granted_by: issuer,
        intent_id: intentId,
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
        actor_id: issuer,
        intent_id: intentId,
        request_digest: digest,
        reason: `founder-setup:signup:${scope.signupId}`,
      },
    });
  }
}
