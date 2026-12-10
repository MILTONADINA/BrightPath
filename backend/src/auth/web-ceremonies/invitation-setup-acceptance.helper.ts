import { HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { InvitationPolicyPorts } from '../../identity/identity-invitation.ports';
import { acceptIdentityInvitation } from '../../identity/identity-invitation-accept.helper';
import { hashInvitationToken, normaliseInvitationContact } from '../../identity/identity-invitation-token.helper';
import type { InvitationSetupInput } from './invitation-setup.helper';
import { ceremonyLinkInvalid, ceremonyUnavailable } from './ceremony-errors.helper';

/** One claim lock covers provider creation AND the existing consume/grant
 * transaction. A concurrent completion never changes the winner's password.
 * Provider ambiguity may leave an ungranted subject, never a session or grant;
 * retries never reset an existing subject's credentials. */
export async function completeInvitationAcceptance(
  deps: { prisma: PrismaService; ports: InvitationPolicyPorts },
  input: InvitationSetupInput,
  prepare: () => Promise<void>,
): Promise<void> {
  if (!/^[0-9a-f]{64}$/.test(input.token) || !input.intentId) throw ceremonyLinkInvalid();
  const started = performance.now();
  try {
    await deps.prisma.$transaction(async (tx) => {
      const digest = hashInvitationToken(input.token);
      await tx.$executeRaw(Prisma.sql`
        SELECT pg_advisory_xact_lock(hashtextextended(${`invitation-setup:${digest}`}::text, 0))`);
      const row = await tx.identity_invitations.findFirst({
        where: { token_hash: digest, state: 'pending', purpose: 'staff', expires_at: { gt: new Date() } },
        select: { id: true },
      });
      if (!row) throw ceremonyLinkInvalid();
      await prepare();
      const contact = normaliseInvitationContact(input.contactEmail);
      const subjects = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT id FROM auth.users WHERE lower(email) = lower(${contact}::text)
          AND deleted_at IS NULL AND is_anonymous = false AND is_sso_user = false
          AND (banned_until IS NULL OR banned_until <= now()) LIMIT 2`);
      if (subjects.length !== 1) throw ceremonyLinkInvalid();
      await acceptIdentityInvitation(
        { prisma: deps.prisma, ports: deps.ports, transaction: tx },
        { subjectId: subjects[0].id, tenantId: null, verifiedEmail: contact, now: new Date() },
        { token: input.token, intent_id: input.intentId ?? '' },
      );
    }, { timeout: 30_000, maxWait: 5_000 });
  } catch (error) {
    // Uniform token/authority refusals, never provider/storage details.
    if (error instanceof HttpException) {
      if ([403, 404, 409].includes(error.getStatus())) throw ceremonyLinkInvalid();
      throw error;
    }
    throw ceremonyUnavailable();
  } finally {
    const remaining = 1000 - (performance.now() - started);
    if (remaining > 0) await new Promise<void>((resolve) => setTimeout(resolve, Math.ceil(remaining)));
  }
}
