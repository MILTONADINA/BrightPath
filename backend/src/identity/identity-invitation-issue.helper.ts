import type { Prisma } from '@prisma/client';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import {
  invitationExpiresAt,
  requireIdentityCeremonyConfig,
} from './identity-ceremony.config';
import {
  assertInvitationQuota,
  invitationNotIssued,
} from './identity-invitation-issue-policy.helper';
import {
  digestInvitationContact,
  hashInvitationToken,
  issueInvitationToken,
} from './identity-invitation-token.helper';
import type { InvitationPolicyPorts } from './identity-invitation.ports';
import {
  requireGuardianInvitationBinding,
  type GuardianBinding,
} from './identity-invitation-guardian-binding.helper';
import {
  isUniqueViolation,
  relationshipRequestDigest,
} from './learner-relationship-write.helper';
import { invitationSetupUrl } from './invitation-setup-link-delivery.adapter';
import type {
  IdentityInvitationIssueDto,
  IdentityInvitationIssuedDto,
  IdentityInvitationIssuedWithLinkDto,
} from './dto/identity-invitation.dto';

/**
 * US-21.2 / FR-020 / FR-025: issue one hashed, scope-bound pending invitation.
 * Order: configuration, scope, ceiling, separation of duty, replay, quota —
 * all before any row or notification exists. The row and its audit fact
 * commit together; a delivery failure withdraws the pending row so it never
 * lingers (FR-020). Every refusal a caller sees is identity-neutral.
 */
export interface InvitationIssueContext {
  tenantId: string;
  actorUserId: string;
  scope: ActorOrganizationScope;
  now: Date;
}

export interface InvitationIssueDeps {
  prisma: PrismaService;
  ports: InvitationPolicyPorts;
  /** Validated https portal origin; without it no link is returned (INV-SEC-218). */
  linkOrigin?: string | null;
}

function view(row: {
  id: string;
  state: string;
  expires_at: Date;
  version: number;
}): IdentityInvitationIssuedDto {
  return {
    id: row.id,
    state: row.state,
    expires_at: row.expires_at.toISOString(),
    version: row.version,
  };
}

/**
 * P3 G-10: the purpose and the relationship are one contract. A guardian
 * invitation names exactly one relationship; a staff invitation names none, so
 * no caller can leave the two ambiguous. Shape errors answer 400 (public
 * contract), never the identity-neutral refusal.
 */
function assertGuardianInvitationShape(body: IdentityInvitationIssueDto): void {
  if (body.purpose === 'guardian' && !body.relationship_id) {
    throw new BadRequestException(
      'A guardian invitation must name exactly one learner relationship.',
    );
  }
  if (body.purpose !== 'guardian' && body.relationship_id !== undefined) {
    throw new BadRequestException(
      'Only a guardian invitation may name a learner relationship.',
    );
  }
}

export async function issueIdentityInvitation(
  deps: InvitationIssueDeps,
  ctx: InvitationIssueContext,
  body: IdentityInvitationIssueDto,
): Promise<IdentityInvitationIssuedWithLinkDto> {
  const config = requireIdentityCeremonyConfig();
  if (!scopeCoversOrganization(ctx.scope, body.organization_id)) {
    throw new ForbiddenException('This action is not permitted.');
  }
  // P3 G-10: an explicit purpose/relationship contract, refused before any read.
  assertGuardianInvitationShape(body);
  const guardian: GuardianBinding | null =
    body.purpose === 'guardian'
      ? await requireGuardianInvitationBinding(deps.prisma, {
          tenantId: ctx.tenantId,
          organizationId: body.organization_id,
          relationshipId: body.relationship_id ?? null,
          now: ctx.now,
        })
      : null;
  const policy = {
    tenantId: ctx.tenantId,
    inviterId: ctx.actorUserId,
    organizationId: body.organization_id,
    capabilityCeilingRef: body.capability_ceiling_ref,
  };
  if (!(await deps.ports.withinInviterCeiling(policy))) {
    throw new ForbiddenException('This action is not permitted.');
  }
  if (!(await deps.ports.separationOfDutyClear(policy))) {
    throw new ForbiddenException('This action is not permitted.');
  }
  const { intent_id } = body;
  const digest = invitationIssueDigest(ctx.actorUserId, body);
  const prior = await deps.prisma.identity_invitations.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      issued_by: ctx.actorUserId,
      issue_intent_id: intent_id,
    },
    select: {
      id: true,
      state: true,
      expires_at: true,
      version: true,
      request_digest: true,
    },
  });
  if (prior) {
    if (prior.request_digest !== digest) {
      throw new ConflictException({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
        message: 'This intent is already bound to different request content.',
      });
    }
    return { ...view(prior), link_shown: false };
  }
  await assertInvitationQuota(deps.prisma, {
    tenantId: ctx.tenantId,
    inviterId: ctx.actorUserId,
    organizationId: body.organization_id,
    now: ctx.now,
  });
  const token = issueInvitationToken();
  const expiresAt = invitationExpiresAt(ctx.now, config);
  let created: { id: string; state: string; expires_at: Date; version: number };
  try {
    created = await deps.prisma.$transaction((tx) =>
      writePendingInvitation(tx, ctx, body, {
        token,
        expiresAt,
        digest,
        relationshipId: guardian?.relationshipId ?? null,
      }),
    );
  } catch (error) {
    // Duplicate pending contact or a concurrent issue: one neutral answer.
    if (isUniqueViolation(error)) throw invitationNotIssued();
    throw error;
  }
  const delivered = await deps.ports.deliver({
    tenantId: ctx.tenantId,
    organizationId: body.organization_id,
    invitationId: created.id,
    contactEmail: body.contact_email,
    token,
    expiresAt,
  });
  if (delivered !== 'sent') {
    await withdrawUndelivered(deps.prisma, ctx, created.id);
    throw invitationNotIssued();
  }
  // INV-SEC-218: the link exists only here, in this response; it is not
  // stored, logged or audited, and a replay of the intent never returns it.
  return deps.linkOrigin
    ? {
        ...view(created),
        setup_link: invitationSetupUrl(deps.linkOrigin, token),
        link_shown: true,
      }
    : { ...view(created), link_shown: false };
}

/**
 * FR-003 semantic digest of an issue request: operation, issuer and the
 * effect-defining content with the contact normalised (intent excluded).
 */
export function invitationIssueDigest(
  actorUserId: string,
  body: IdentityInvitationIssueDto,
): string {
  const { intent_id: _intent, ...content } = body;
  return relationshipRequestDigest('invitation.issue', actorUserId, {
    ...content,
    contact_email: content.contact_email.trim().toLowerCase(),
  });
}

/**
 * The one write of a pending invitation: the hashed row and its audit fact,
 * in the caller's transaction. Used by the issue path above and by tenant
 * provisioning (BP-TENANT-PROVISION-001), which writes the bootstrap-owner
 * invitation in the same transaction as the tenant aggregate.
 */
export async function writePendingInvitation(
  tx: Pick<Prisma.TransactionClient, 'identity_invitations' | 'audit_logs'>,
  ctx: Pick<InvitationIssueContext, 'tenantId' | 'actorUserId'>,
  body: Omit<IdentityInvitationIssueDto, 'contact_email'> &
    Partial<Pick<IdentityInvitationIssueDto, 'contact_email'>>,
  secret: {
    token: string;
    expiresAt: Date;
    digest: string;
    relationshipId: string | null;
    /** Reissue copies the revoked row's digest; no plaintext address exists then. */
    contactDigest?: string;
    /** SETUP-EXISTING-SUBJECT: only an authorized reissue copies this lineage. */
    setupClaim?: {
      subjectId: string | null;
      claimedAt: Date | null;
      predecessorId: string;
    };
  },
): Promise<{ id: string; state: string; expires_at: Date; version: number }> {
  const contactDigest =
    secret.contactDigest ??
    (body.contact_email === undefined
      ? null
      : digestInvitationContact(body.contact_email));
  if (contactDigest === null) {
    throw new Error('A pending invitation needs a contact or a contact digest');
  }
  const row = await tx.identity_invitations.create({
    data: {
      tenant_id: ctx.tenantId,
      organization_id: body.organization_id,
      token_hash: hashInvitationToken(secret.token),
      intended_contact_digest: contactDigest,
      capability_ceiling_ref: body.capability_ceiling_ref,
      purpose: body.purpose ?? 'staff',
      relationship_id: secret.relationshipId,
      ...(secret.setupClaim
        ? {
            setup_claim_subject_id: secret.setupClaim.subjectId,
            setup_claimed_at: secret.setupClaim.claimedAt,
            reissued_from: secret.setupClaim.predecessorId,
          }
        : {}),
      state: 'pending',
      expires_at: secret.expiresAt,
      issued_by: ctx.actorUserId,
      issue_intent_id: body.intent_id,
      request_digest: secret.digest,
      version: 1,
    },
    select: { id: true, state: true, expires_at: true, version: true },
  });
  await tx.audit_logs.create({
    data: {
      tenant_id: ctx.tenantId,
      user_id: ctx.actorUserId,
      action: 'identity.invitation.issued',
      resource_type: 'identity_invitation',
      resource_id: row.id,
      school_id: body.organization_id,
      status: 'success',
      changes: { version: 1 },
    },
  });
  return row;
}

/** FR-020: a pending invitation whose delivery failed never stays usable. */
export async function withdrawUndelivered(
  prisma: Pick<PrismaService, '$transaction'>,
  ctx: Pick<InvitationIssueContext, 'tenantId' | 'actorUserId'>,
  invitationId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const updated = await tx.identity_invitations.updateMany({
      where: {
        id: invitationId,
        tenant_id: ctx.tenantId,
        state: 'pending',
        version: 1,
      },
      data: { state: 'withdrawn', version: 2, updated_at: new Date() },
    });
    if (updated.count !== 1) return;
    await tx.audit_logs.create({
      data: {
        tenant_id: ctx.tenantId,
        user_id: ctx.actorUserId,
        action: 'identity.invitation.withdrawn',
        resource_type: 'identity_invitation:delivery_failed',
        resource_id: invitationId,
        status: 'success',
        changes: { version: 2 },
      },
    });
  });
}
