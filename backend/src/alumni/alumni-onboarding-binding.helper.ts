import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  bindingVerdict,
  fieldChoiceVerdict,
  INVITATION_CLAIM_ATTEMPTS,
  type EligibilityState,
} from '../common/graph-alumni-onboarding-events-contribution-policy-helper';
import {
  type AlumniOecDeps,
  domainError,
  notFound,
  refuse,
} from './alumni-onboarding-events-contribution.helper';
import {
  hashInvitationSecret,
  type AlumniOnboardingPorts,
} from './alumni-onboarding-invitation.helper';

/**
 * FR-003 / FR-004 / US-48.2: bind the current principal to the exact eligible
 * graduate, then record field-by-field choices.
 *
 * An emailed secret is not proof of identity: the ceremony evidence must name
 * the same graduate as the eligibility. Each claim spends one of the three
 * attempts before it is evaluated, so a refused claim still counts.
 */

export async function acceptInvitation(
  deps: AlumniOecDeps,
  ports: AlumniOnboardingPorts,
  input: {
    tenantId: string;
    principalId: string;
    secret: string;
    ceremonyEvidenceRef: string;
    intentId: string;
  },
  now: Date = new Date(),
) {
  const invitation = await deps.prisma.alumni_invitations.findFirst({
    where: {
      tenant_id: input.tenantId,
      secret_hash: hashInvitationSecret(input.secret),
    },
  });
  if (!invitation) throw notFound();
  const scope = {
    tenant_id: input.tenantId,
    organization_id: invitation.organization_id,
  };
  const actor = {
    tenantId: input.tenantId,
    organizationId: invitation.organization_id,
    userId: input.principalId,
  };

  // Lost-response recovery: the same principal replaying its own committed
  // acceptance receives the committed binding, nothing new.
  if (
    invitation.state === 'ACCEPTED' &&
    invitation.bound_principal_id === input.principalId &&
    invitation.binding_id
  ) {
    const committed = await deps.prisma.alumni_identity_bindings.findFirst({
      where: { ...scope, id: invitation.binding_id },
    });
    if (committed)
      return { binding_id: committed.id, version: committed.version };
  }

  const spent = await deps.prisma.alumni_invitations.updateMany({
    where: {
      ...scope,
      id: invitation.id,
      state: 'ISSUED',
      claim_attempts: { lt: INVITATION_CLAIM_ATTEMPTS },
    },
    data: { claim_attempts: { increment: 1 }, updated_at: now },
  });

  const eligibility = await deps.prisma.alumni_eligibility.findFirst({
    where: { ...scope, id: invitation.eligibility_id },
  });
  if (!eligibility) throw notFound();
  const subject = await ports.ceremonySubject(
    input.tenantId,
    input.principalId,
    input.ceremonyEvidenceRef,
  );
  const [principalBinding, graduateBinding] = await Promise.all([
    deps.prisma.alumni_identity_bindings.findFirst({
      where: { ...scope, principal_id: input.principalId },
    }),
    deps.prisma.alumni_identity_bindings.findFirst({
      where: { ...scope, student_id: eligibility.student_id },
    }),
  ]);
  const verdict = bindingVerdict({
    invitationState: invitation.state as never,
    expiresAt: invitation.expires_at,
    now,
    claimAttempts:
      spent.count === 1 ? invitation.claim_attempts : INVITATION_CLAIM_ATTEMPTS,
    eligibilityState: eligibility.state as EligibilityState,
    ceremonySubjectMatchesGraduate:
      subject?.studentId === eligibility.student_id,
    principalBoundToOtherGraduate:
      !!principalBinding &&
      principalBinding.student_id !== eligibility.student_id,
    graduateBoundToOtherPrincipal:
      !!graduateBinding && graduateBinding.principal_id !== input.principalId,
  });
  if (!verdict.ok) await refuse(deps, actor, 'invitation.accept', verdict);

  try {
    return await deps.prisma.$transaction(async (tx) => {
      // Two awards, one alumnus: a second eligibility joins the existing binding.
      const binding =
        principalBinding ??
        (await tx.alumni_identity_bindings.create({
          data: {
            ...scope,
            student_id: eligibility.student_id,
            principal_id: input.principalId,
            evidence_ref: input.ceremonyEvidenceRef,
            intent_id: input.intentId,
          },
        }));
      const accepted = await tx.alumni_invitations.updateMany({
        where: { ...scope, id: invitation.id, state: 'ISSUED' },
        data: {
          state: 'ACCEPTED',
          bound_principal_id: input.principalId,
          binding_id: binding.id,
          updated_at: now,
        },
      });
      const bound = await tx.alumni_eligibility.updateMany({
        where: {
          ...scope,
          id: eligibility.id,
          state: 'INVITED',
          version: eligibility.version,
        },
        data: { state: 'BOUND', version: { increment: 1 }, updated_at: now },
      });
      if (accepted.count !== 1 || bound.count !== 1) {
        throw domainError(ErrorCode.ALUMNI_INVITATION_REPLAYED);
      }
      await deps.audit.logAwait(
        {
          tenantId: input.tenantId,
          userId: input.principalId,
          action: 'CREATE',
          resourceType: 'alumni.binding.created',
          resourceId: binding.id,
          schoolId: invitation.organization_id,
        },
        { tx },
      );
      return { binding_id: binding.id, version: binding.version };
    });
  } catch (error) {
    // A concurrent bind of the same principal or graduate loses on the unique key.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw domainError(ErrorCode.ALUMNI_BINDING_DUPLICATE);
    }
    throw error;
  }
}

/** Field catalogue and persistence belong to BPB-ALUMNI-PROFILE-CONSENT (feature 50). */
export interface AlumniProfileConsentPorts {
  catalogue(
    tenantId: string,
    organizationId: string,
  ): Promise<{ fields: string[]; audiences: string[] }>;
  recordFieldChoice(input: {
    tenantId: string;
    organizationId: string;
    bindingId: string;
    field: string;
    value: string;
    requestedAudience: string;
    effectiveAudience: string;
    purposes: string[];
    intentId: string;
    expectedVersion: number;
  }): Promise<{ version: number; requiresReview: boolean }>;
}

/** Feature 50 has not shipped its tables: the catalogue is empty, so every field is refused. */
export const UNCONFIGURED_PROFILE_CONSENT_PORTS: AlumniProfileConsentPorts = {
  catalogue: () => Promise.resolve({ fields: [], audiences: [] }),
  recordFieldChoice: () => {
    return Promise.reject(domainError(ErrorCode.ALUMNI_FIELD_NOT_PERMITTED));
  },
};

export async function putFieldPublication(
  deps: AlumniOecDeps,
  ports: AlumniProfileConsentPorts,
  input: {
    tenantId: string;
    organizationId: string;
    principalId: string;
    field: string;
    value: string;
    audience: string;
    purposes: string[];
    intentId: string;
    expectedVersion: number;
  },
) {
  // The alumnus relationship is the only authority; the school is derived from it.
  const binding = await deps.prisma.alumni_identity_bindings.findFirst({
    where: {
      tenant_id: input.tenantId,
      organization_id: input.organizationId,
      principal_id: input.principalId,
    },
  });
  if (!binding) throw notFound();
  const actor = {
    tenantId: input.tenantId,
    organizationId: binding.organization_id,
    userId: input.principalId,
  };
  const catalogue = await ports.catalogue(
    input.tenantId,
    binding.organization_id,
  );
  const verdict = fieldChoiceVerdict({
    field: input.field,
    catalogueFields: catalogue.fields,
    audience: input.audience,
    catalogueAudiences: catalogue.audiences,
    suppliedByGraduate: true,
  });
  if (!verdict.ok) return refuse(deps, actor, 'field.publication', verdict);
  const result = await ports.recordFieldChoice({
    tenantId: input.tenantId,
    organizationId: binding.organization_id,
    bindingId: binding.id,
    field: input.field,
    value: input.value,
    requestedAudience: input.audience,
    effectiveAudience: verdict.value.effectiveAudience,
    purposes: input.purposes,
    intentId: input.intentId,
    expectedVersion: input.expectedVersion,
  });
  await deps.audit.logAwait(
    {
      tenantId: input.tenantId,
      userId: input.principalId,
      action: 'UPDATE',
      resourceType: 'alumni.field.choice',
      resourceId: binding.id,
      schoolId: binding.organization_id,
      changes: {
        field: input.field,
        requires_review: verdict.value.requiresReview,
      },
    },
    { failClosed: true },
  );
  return {
    field: input.field,
    effective_audience: verdict.value.effectiveAudience,
    requires_review: verdict.value.requiresReview,
    version: result.version,
  };
}
