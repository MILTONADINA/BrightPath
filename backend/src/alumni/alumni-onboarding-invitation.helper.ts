import { createHash, randomBytes } from 'crypto';
import { ErrorCode } from '../common/errors/error-codes';
import {
  eligibilityVerdict,
  INVITATION_EXPIRY_SECONDS,
  INVITATION_ISSUE_WINDOW_SECONDS,
  invitationIssueVerdict,
  invitationOutcomeTransition,
  type EligibilityState,
  type InvitationOutcome,
} from '../common/graph-alumni-onboarding-events-contribution-policy-helper';
import {
  type AlumniOecActor,
  type AlumniOecDeps,
  domainError,
  enforce,
  notFound,
  refuse,
  replayOrConflict,
} from './alumni-onboarding-events-contribution.helper';

/**
 * FR-001 / FR-002 / US-48.1: private eligibility from a published award and
 * an invitation through a verified, consented destination.
 *
 * Eligibility holds references only (student, immutable award, purpose and
 * legal basis): no name, contact or award text is copied, and nothing here
 * writes the legacy `alumni` table, so no searchable profile can result.
 */

export interface AwardFacts {
  studentId: string;
  organizationId: string;
  published: boolean;
}

/** Adapters for facts owned by other features. */
export interface AlumniOnboardingPorts {
  /** BPA-ACADEMIC-PUBLICATION: the immutable award, in the tenant. */
  awardFacts(tenantId: string, awardRefId: string): Promise<AwardFacts | null>;
  /** LB-08: approved alumni purpose and legal basis for the leaf school. */
  purposeBasis(
    tenantId: string,
    organizationId: string,
  ): Promise<{ purposeRef: string; legalBasisRef: string } | null>;
  /** Verified destination and consented channel for this graduate. */
  destination(
    tenantId: string,
    studentId: string,
    destinationRef: string,
  ): Promise<{ verified: boolean; channelConsented: boolean }>;
  /** Sandbox/adapter sender; never a live provider in this build. */
  senderAdmitted(): boolean;
  send(input: {
    destinationRef: string;
    secret: string;
    expiresAt: Date;
  }): Promise<void>;
  /** Profile-approved identity ceremony: the graduate the evidence proves. */
  ceremonySubject(
    tenantId: string,
    principalId: string,
    ceremonyEvidenceRef: string,
  ): Promise<{ studentId: string } | null>;
}

/**
 * Nothing is configured: no academic publication feed, no LB-08 matrix row,
 * no verified destination, no admitted sender and no alumni ceremony
 * (OWNER-IDENTITY-001). Every onboarding operation therefore refuses.
 */
export const UNCONFIGURED_ONBOARDING_PORTS: AlumniOnboardingPorts = {
  awardFacts: () => Promise.resolve(null),
  purposeBasis: () => Promise.resolve(null),
  destination: () =>
    Promise.resolve({ verified: false, channelConsented: false }),
  senderAdmitted: () => false,
  send: () => {
    return Promise.reject(domainError(ErrorCode.ALUMNI_PROVIDER_UNADMITTED));
  },
  ceremonySubject: () => Promise.resolve(null),
};

export const hashInvitationSecret = (secret: string): string =>
  createHash('sha256').update(secret, 'utf8').digest('hex');

/**
 * Server job entry (no client route): create the minimum private eligibility
 * for one published award. Without purpose and legal basis nothing is
 * written.
 */
export async function createEligibilityFromAward(
  deps: AlumniOecDeps,
  ports: AlumniOnboardingPorts,
  input: { tenantId: string; awardRefId: string; intentId: string },
) {
  const award = await ports.awardFacts(input.tenantId, input.awardRefId);
  if (!award) throw notFound();
  const actor = {
    tenantId: input.tenantId,
    organizationId: award.organizationId,
    userId: null,
  };
  const basis = await ports.purposeBasis(input.tenantId, award.organizationId);
  await enforce(
    deps,
    actor,
    'eligibility.create',
    eligibilityVerdict({
      awardPublished: award.published,
      purposeRef: basis?.purposeRef ?? null,
      legalBasisRef: basis?.legalBasisRef ?? null,
    }),
  );
  const existing = await deps.prisma.alumni_eligibility.findFirst({
    where: {
      tenant_id: input.tenantId,
      organization_id: award.organizationId,
      award_ref_id: input.awardRefId,
    },
  });
  if (existing)
    return replayOrConflict(
      existing,
      (row) => row.intent_id === input.intentId,
    );
  return deps.prisma.$transaction(async (tx) => {
    const row = await tx.alumni_eligibility.create({
      data: {
        tenant_id: input.tenantId,
        organization_id: award.organizationId,
        student_id: award.studentId,
        award_ref_id: input.awardRefId,
        purpose_ref: basis!.purposeRef,
        legal_basis_ref: basis!.legalBasisRef,
        state: 'ELIGIBLE',
        intent_id: input.intentId,
      },
    });
    await deps.audit.logAwait(
      {
        tenantId: input.tenantId,
        userId: null,
        action: 'CREATE',
        resourceType: 'alumni.eligibility.created',
        resourceId: row.id,
        schoolId: award.organizationId,
      },
      { tx },
    );
    return row;
  });
}

export async function issueInvitation(
  deps: AlumniOecDeps,
  ports: AlumniOnboardingPorts,
  actor: AlumniOecActor,
  body: { eligibility_id: string; destination_ref: string; intent_id: string },
  now: Date = new Date(),
) {
  if (!actor.capabilities.has('alumni.invite')) {
    await refuse(deps, actor, 'invitation.issue', {
      code: ErrorCode.ALUMNI_CAPABILITY_MISSING,
    });
  }
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: actor.organizationId,
  };
  const prior = await deps.prisma.alumni_invitations.findFirst({
    where: { ...scope, intent_id: body.intent_id },
  });
  const replay = replayOrConflict(
    prior,
    (row) =>
      row.eligibility_id === body.eligibility_id &&
      row.destination_ref === body.destination_ref,
  );
  if (replay)
    return {
      id: replay.id,
      state: replay.state,
      expires_at: replay.expires_at.toISOString(),
    };

  const eligibility = await deps.prisma.alumni_eligibility.findFirst({
    where: { ...scope, id: body.eligibility_id },
  });
  if (!eligibility) throw notFound();
  const destination = await ports.destination(
    actor.tenantId,
    eligibility.student_id,
    body.destination_ref,
  );
  const windowStart = new Date(
    now.getTime() - INVITATION_ISSUE_WINDOW_SECONDS * 1000,
  );
  const issuedInWindow = await deps.prisma.alumni_invitations.count({
    where: {
      ...scope,
      destination_ref: body.destination_ref,
      purpose_ref: eligibility.purpose_ref,
      created_at: { gte: windowStart },
    },
  });
  await enforce(
    deps,
    actor,
    'invitation.issue',
    invitationIssueVerdict({
      eligibilityState: eligibility.state as EligibilityState,
      destinationVerified: destination.verified,
      channelConsented: destination.channelConsented,
      issuedInWindow,
    }),
  );
  if (!ports.senderAdmitted()) {
    await refuse(deps, actor, 'invitation.issue', {
      code: ErrorCode.ALUMNI_PROVIDER_UNADMITTED,
      signal: 'alumni_invitation_denied',
    });
  }

  const secret = randomBytes(32).toString('base64url');
  const expiresAt = new Date(now.getTime() + INVITATION_EXPIRY_SECONDS * 1000);
  const invitation = await deps.prisma.$transaction(async (tx) => {
    const moved = await tx.alumni_eligibility.updateMany({
      where: {
        ...scope,
        id: eligibility.id,
        version: eligibility.version,
        state: eligibility.state,
      },
      data: { state: 'INVITED', version: { increment: 1 }, updated_at: now },
    });
    if (moved.count !== 1) throw domainError(ErrorCode.ALUMNI_VERSION_STALE);
    const row = await tx.alumni_invitations.create({
      data: {
        ...scope,
        eligibility_id: eligibility.id,
        secret_hash: hashInvitationSecret(secret),
        destination_ref: body.destination_ref,
        purpose_ref: eligibility.purpose_ref,
        expires_at: expiresAt,
        state: 'ISSUED',
        issued_by: actor.userId,
        intent_id: body.intent_id,
      },
    });
    // The secret itself is never audited or returned.
    await deps.audit.logAwait(
      {
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'CREATE',
        resourceType: 'alumni.invitation.issued',
        resourceId: row.id,
        schoolId: actor.organizationId,
      },
      { tx },
    );
    return row;
  });
  try {
    await ports.send({
      destinationRef: body.destination_ref,
      secret,
      expiresAt,
    });
  } catch {
    await settleInvitationOutcome(deps, {
      ...scope,
      invitationId: invitation.id,
      outcome: 'BOUNCED',
    });
    return {
      id: invitation.id,
      state: 'BOUNCED',
      expires_at: expiresAt.toISOString(),
    };
  }
  return {
    id: invitation.id,
    state: invitation.state,
    expires_at: expiresAt.toISOString(),
  };
}

/**
 * Decline, expiry, bounce and withdrawal (job or provider callback). Only the
 * private eligibility and invitation states move; no profile and no academic
 * record is touched.
 */
export async function settleInvitationOutcome(
  deps: AlumniOecDeps,
  input: {
    tenant_id: string;
    organization_id: string;
    invitationId: string;
    outcome: InvitationOutcome;
  },
) {
  const scope = {
    tenant_id: input.tenant_id,
    organization_id: input.organization_id,
  };
  return deps.prisma.$transaction(async (tx) => {
    const invitation = await tx.alumni_invitations.findFirst({
      where: { ...scope, id: input.invitationId },
    });
    if (!invitation) throw notFound();
    const eligibility = await tx.alumni_eligibility.findFirst({
      where: { ...scope, id: invitation.eligibility_id },
    });
    if (!eligibility) throw notFound();
    const verdict = invitationOutcomeTransition(
      eligibility.state as EligibilityState,
      input.outcome,
    );
    if (!verdict.ok) throw domainError(verdict.code);
    await tx.alumni_eligibility.updateMany({
      where: { ...scope, id: eligibility.id, version: eligibility.version },
      data: {
        state: verdict.value.next,
        version: { increment: 1 },
        updated_at: new Date(),
      },
    });
    if (invitation.state === 'ISSUED' && input.outcome !== 'WITHDRAWN') {
      await tx.alumni_invitations.updateMany({
        where: { ...scope, id: invitation.id, state: 'ISSUED' },
        data: { state: input.outcome, updated_at: new Date() },
      });
    }
    await deps.audit.logAwait(
      {
        tenantId: input.tenant_id,
        userId: null,
        action: 'UPDATE',
        resourceType: 'alumni.invitation.denied',
        resourceId: invitation.id,
        schoolId: input.organization_id,
        changes: { outcome: input.outcome },
      },
      { tx },
    );
    return { state: verdict.value.next };
  });
}
