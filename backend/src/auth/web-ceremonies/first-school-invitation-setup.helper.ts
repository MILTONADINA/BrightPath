import { randomUUID } from 'node:crypto';
import type { ExecutionContext } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { readConfirmedProviderEmail } from '../confirmed-provider-email.helper';
import { acceptIdentityInvitation } from '../../identity/identity-invitation-accept.helper';
import { assertRouteRequirementAdmitted } from '../../identity/identity-route-admission.helper';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../../release-authority/staging-boot-policy.loader';
import { recordInvitationRefusal } from '../../identity/identity-invitation-refusal.helper';
import type { InvitationPolicyPorts } from '../../identity/identity-invitation.ports';
import {
  matchesInvitationContactDigest,
  normaliseInvitationContact,
} from '../../identity/identity-invitation-token.helper';
import { PasswordPolicy } from '../password-policy';
import {
  ceremonyLinkInvalid,
  ceremonyUnavailable,
  passwordPolicyRejected,
} from './ceremony-errors.helper';
import {
  isInvitationSetupToken,
  readInvitationSetupClaim,
  ensureInvitationSetupProfile,
  INVITATION_SETUP_SUCCESS_FLOOR_MS,
  type InvitationSubjectPort,
} from './invitation-setup.helper';

export interface FirstSchoolSetupDeps {
  prisma: PrismaService;
  provider: InvitationSubjectPort;
  ports: InvitationPolicyPorts;
  now?: () => number;
  floorMs?: number;
}

/**
 * BM-193: setup/complete accepts an invitation too, so its invitation branch
 * answers the same requirement as invitations/accept, before any read or
 * write. No admission set means refused.
 */
export function invitationSetupAdmission(
  release: Pick<
    ReleaseAdmissionSet,
    'admitted' | 'cellOverrides'
  > = EMPTY_RELEASE_ADMISSION,
): (context?: ExecutionContext) => void {
  return (context) =>
    assertRouteRequirementAdmitted(
      'BP-INVITATION-ACCEPT-001',
      release,
      context,
    );
}

/**
 * Amendment 5 row 11 / SETUP-EXISTING-SUBJECT: the invitation owns the subject
 * reference BEFORE provider creation. Creation uses that reserved id, so an
 * interrupted HTTP exchange cannot orphan the claim or recover by contact.
 * Setup itself consumes the invitation and grants, then requires fresh login.
 */
export class FirstSchoolInvitationSetup {
  constructor(private readonly deps: FirstSchoolSetupDeps) {}

  async complete(input: {
    token: string;
    contactEmail: string;
    newPassword: string;
  }): Promise<void> {
    if (!isInvitationSetupToken(input.token)) throw ceremonyLinkInvalid();
    if (!PasswordPolicy.validate(input.newPassword).valid)
      throw passwordPolicyRejected();
    const started = performance.now();
    try {
      await this.completeClaim(input);
    } catch (error) {
      if (error instanceof DomainException) throw error;
      throw ceremonyUnavailable();
    } finally {
      const floor = this.deps.floorMs ?? INVITATION_SETUP_SUCCESS_FLOOR_MS;
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const remaining = floor - (performance.now() - started);
        if (remaining <= 0) break;
        await new Promise<void>((resolve) =>
          setTimeout(resolve, Math.ceil(remaining)),
        );
      }
    }
  }

  private async completeClaim(input: {
    token: string;
    contactEmail: string;
    newPassword: string;
  }): Promise<void> {
    const { prisma } = this.deps;
    const now = new Date(this.deps.now?.() ?? Date.now());
    const row = await readInvitationSetupClaim(prisma, input.token).catch(
      () => {
        throw ceremonyUnavailable();
      },
    );
    if (
      !row ||
      row.expires_at <= now ||
      row.purpose !== 'staff' ||
      !matchesInvitationContactDigest(
        row.intended_contact_digest,
        input.contactEmail,
      )
    )
      throw ceremonyLinkInvalid();
    // Same-claim replay has no credential, grant or audit side effect.
    if (
      row.state === 'consumed' &&
      row.setup_claim_subject_id &&
      row.consumed_by_subject === row.setup_claim_subject_id
    )
      return;
    if (row.state !== 'pending') throw ceremonyLinkInvalid();
    let subjectId = row.setup_claim_subject_id;
    if (!subjectId) {
      const reserved = randomUUID();
      const updated = await prisma.identity_invitations.updateMany({
        where: {
          id: row.id,
          tenant_id: row.tenant_id,
          state: 'pending',
          setup_claim_subject_id: null,
          expires_at: { gt: now },
        },
        data: { setup_claim_subject_id: reserved, setup_claimed_at: now },
      });
      if (updated.count === 1) subjectId = reserved;
      else {
        const winner = await prisma.identity_invitations.findFirst({
          where: {
            id: row.id,
            tenant_id: row.tenant_id,
            state: 'pending',
            expires_at: { gt: now },
          },
          select: { setup_claim_subject_id: true },
        });
        subjectId = winner?.setup_claim_subject_id ?? null;
      }
    }
    if (!subjectId) throw ceremonyLinkInvalid();
    const email = normaliseInvitationContact(input.contactEmail);
    let confirmed = await readConfirmedProviderEmail(prisma, subjectId);
    if (confirmed === null) {
      if (await this.hasExistingContact(email, subjectId))
        return this.existingNotBound(row);
      try {
        const created = await this.deps.provider.createEmailPasswordSubject({
          email,
          password: input.newPassword,
          subjectId,
        });
        if (created.subjectId !== subjectId) throw ceremonyUnavailable();
      } catch {
        // Lost creation response: reconcile only the pre-recorded subject id.
        confirmed = await readConfirmedProviderEmail(prisma, subjectId);
        if (confirmed === null) {
          if (await this.hasExistingContact(email, subjectId))
            return this.existingNotBound(row);
          throw ceremonyUnavailable();
        }
      }
    }
    if (
      confirmed !== null &&
      !matchesInvitationContactDigest(row.intended_contact_digest, confirmed)
    )
      throw ceremonyLinkInvalid();
    await ensureInvitationSetupProfile(prisma, subjectId, email);
    // The existing transaction re-reads provider confirmation, current inviter
    // ceiling and tenant lifecycle, then binds, consumes and grants atomically.
    try {
      await acceptIdentityInvitation(
        { prisma, ports: this.deps.ports },
        { subjectId, tenantId: null, verifiedEmail: email, now },
        { token: input.token, intent_id: row.id },
      );
    } catch (error) {
      const completed = await prisma.identity_invitations.findFirst({
        where: {
          id: row.id,
          tenant_id: row.tenant_id,
          state: 'consumed',
          consumed_by_subject: subjectId,
        },
        select: { id: true },
      });
      if (!completed) throw error;
    }
  }

  private async hasExistingContact(
    email: string,
    subjectId: string,
  ): Promise<boolean> {
    const rows = await this.deps.prisma.$queryRaw<
      Array<{ present: boolean }>
    >(Prisma.sql`
      SELECT true AS present FROM auth.users WHERE lower(email) = ${email}::text
        AND id <> ${subjectId}::uuid AND deleted_at IS NULL LIMIT 1`);
    return rows.length > 0;
  }

  private async existingNotBound(row: {
    id: string;
    tenant_id: string;
  }): Promise<void> {
    await recordInvitationRefusal(this.deps.prisma, {
      tenantId: row.tenant_id,
      invitationId: row.id,
      reason: 'existing_subject_not_bound',
    });
  }
}
