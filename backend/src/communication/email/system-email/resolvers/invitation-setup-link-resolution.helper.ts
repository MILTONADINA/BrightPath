import type { PrismaService } from '../../../../prisma/prisma.service';
import {
  hashInvitationToken,
  matchesInvitationContactDigest,
} from '../../../../identity/identity-invitation-token.helper';
import type {
  SystemEmailContext,
  SystemEmailResolution,
} from '../system-email-boundary.types';
import type { SystemEmailLinkCustody } from '../system-email-link-custody.helper';
import {
  ceremonyLinkMessage,
  type CeremonyLinkTemplate,
} from './ceremony-link-resolution.helper';

export interface InvitationLinkResolutionDeps {
  readonly db: Pick<PrismaService, 'identity_invitations'> & {
    schools: {
      findFirst(input: {
        where: { tenant_id: string; organization_id: string };
        select: { organization_id: true };
      }): Promise<{ organization_id: string } | null>;
    };
  };
  readonly custody: Pick<SystemEmailLinkCustody, 'invitation'>;
  readonly now?: () => number;
}

/** Invitation id selects only persisted provenance; caller scope is a matching constraint. */
export async function resolveInvitationSetupEmail(
  context: SystemEmailContext,
  deps: InvitationLinkResolutionDeps,
  template: CeremonyLinkTemplate,
): Promise<SystemEmailResolution | null> {
  if (context.purpose !== 'ACCOUNT_SETUP_LINK') return null;
  const held = deps.custody.invitation(context.issuanceId);
  if (!held) return null;
  try {
    const url = new URL(held.url);
    const fragment = new URLSearchParams(url.hash.slice(1));
    const token = fragment.get('t');
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.pathname !== '/accept' ||
      url.search ||
      fragment.size !== 2 ||
      fragment.get('purpose') !== 'setup' ||
      !token ||
      !/^[0-9a-f]{64}$/.test(token)
    )
      return null;
    const row = await deps.db.identity_invitations.findFirst({
      where: {
        id: context.issuanceId,
        tenant_id: held.tenantId,
        organization_id: held.organizationId,
        token_hash: hashInvitationToken(token),
        state: 'pending',
        purpose: 'staff',
        expires_at: { gt: new Date((deps.now ?? Date.now)()) },
      },
    });
    if (
      !row ||
      !matchesInvitationContactDigest(
        row.intended_contact_digest,
        held.contactEmail,
      ) ||
      !Number.isSafeInteger(row.version) ||
      row.version < 1
    )
      return null;
    const school = await deps.db.schools.findFirst({
      where: { tenant_id: row.tenant_id, organization_id: row.organization_id },
      select: { organization_id: true },
    });
    if (!school) return null;
    return {
      purpose: 'ACCOUNT_SETUP_LINK',
      issuanceId: context.issuanceId,
      sourceId: row.id,
      generation: row.version,
      expiresAt: row.expires_at,
      admitted: true,
      recipient: held.contactEmail.trim(),
      ...ceremonyLinkMessage(template, held.url),
      origin: url.origin,
      templateVersion: template.templateVersion,
      invitationAuthority: {
        tenantId: row.tenant_id,
        organizationId: row.organization_id,
        inviterId: row.issued_by,
      },
    };
  } catch {
    return null;
  }
}
