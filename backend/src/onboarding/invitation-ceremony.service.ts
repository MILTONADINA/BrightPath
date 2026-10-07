import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { BffCeremonyRuntime } from '../auth/bff-ceremony.runtime';
import type { BffCeremonyComponents } from '../auth/bff-ceremony.runtime';
import {
  accountExists,
  assertPasswordPolicy,
  ceremonyUnavailable,
  currentPasswordInvalid,
  invitationUnavailable,
  linkInvalid,
  passwordRejected,
} from '../auth/bff-ceremony-errors.helper';
import { BFF_PRIVATE_HEADERS } from '../auth/bff-http-policy.helper';
import type { BffAcceptedResponseDto } from '../auth/dto/bff-ceremony.dto';
import { USER_INVITATIONS_V2_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { normalizeCustomInvitationRole } from './custom-invitation-role.policy';
import { toInvitationPreview } from './invitation-preview.helper';
import { OnboardingInvitationAcceptanceService } from './onboarding-invitation-acceptance.service';
import type { InvitationPreviewResponseDto } from './dto/invitation-preview-response.dto';
import type {
  BffInvitationAcceptDto,
  BffInvitationPreviewDto,
} from './dto/invitation-ceremony.dto';

type HttpRequest = Pick<Request, 'headers' | 'rawHeaders' | 'method'>;
type HttpResponse = Pick<Response, 'set'>;

const NO_EMAIL =
  'This invitation cannot be redeemed online. Ask your administrator for a new invitation with an email address.';
const NOT_REDEEMABLE =
  'This role must be provisioned through its domain onboarding endpoint';
/** Acceptance failures that mean "this link is spent", not "something is wrong with it". */
const SPENT = new Set([
  'Invitation not found or already accepted',
  'Invitation has expired',
  'Invitation is no longer available',
]);

/**
 * INV-SEC-030: invitation acceptance as one server-owned transition. The
 * invitation row's status compare-and-swap (claimInvitation) is the single-use
 * capability and its expiry the time bound; the request must satisfy the exact
 * Origin ceremony policy. The server creates the confirmed account bound to
 * the INVITED mailbox (the invitation link is the mailbox proof), stamps a
 * server-only marker, then runs the existing acceptance transaction. A lost
 * response between the two cannot strand the invitee or let a different
 * password take over: the retry resumes only an account this very invitation
 * created and only for the password that account already holds. An account that
 * existed beforehand is never taken over.
 */
@Injectable()
export class InvitationCeremonyService {
  private readonly logger = new Logger(InvitationCeremonyService.name);

  constructor(
    private readonly ceremonies: BffCeremonyRuntime,
    private readonly prisma: PrismaService,
    private readonly acceptance: OnboardingInvitationAcceptanceService,
  ) {}

  private components(
    request: HttpRequest,
    response: HttpResponse,
  ): BffCeremonyComponents {
    response.set(BFF_PRIVATE_HEADERS);
    const components = this.ceremonies.components;
    if (components === null) throw ceremonyUnavailable();
    components.web.policy.assertCeremonyRequest(request);
    return components;
  }

  private async pending(token: string) {
    let invitation;
    try {
      invitation = await this.prisma.user_invitations_v2.findFirst({
        where: { invitation_token: token, status: 'pending' },
        omit: USER_INVITATIONS_V2_UNAPPLIED_OMIT,
      });
    } catch {
      throw new ServiceUnavailableException('Invitation lookup is unavailable');
    }
    if (!invitation || invitation.expires_at <= new Date()) throw linkInvalid();
    return invitation;
  }

  async preview(
    request: HttpRequest,
    response: HttpResponse,
    dto: BffInvitationPreviewDto,
  ): Promise<InvitationPreviewResponseDto> {
    this.components(request, response);
    // The explicit allowlist mapper is the only way anything leaves.
    return toInvitationPreview(await this.pending(dto.token));
  }

  async accept(
    request: HttpRequest,
    response: HttpResponse,
    dto: BffInvitationAcceptDto,
  ): Promise<BffAcceptedResponseDto> {
    const components = this.components(request, response);
    assertPasswordPolicy(dto.password);
    const invitation = await this.pending(dto.token);
    const email = invitation.email?.trim().toLowerCase();
    if (!email) throw invitationUnavailable(NO_EMAIL);
    if (!normalizeCustomInvitationRole(invitation.role))
      throw invitationUnavailable(NOT_REDEEMABLE);

    const { admin, directory, web } = components;
    const created = await admin.createUser({
      email,
      password: dto.password,
      confirmEmail: true,
      userMetadata: {
        full_name: invitation.display_name,
        username: invitation.username,
      },
      appMetadata: { invitation_id: invitation.id },
    });
    let userId: string;
    if (created.outcome === 'created') userId = created.userId;
    else if (created.outcome === 'exists') {
      // Resume ONLY an account this very invitation created, and only for the
      // password it already holds. Anything else is somebody's existing account.
      const account = await directory.findByEmail(email);
      if (account === null || account.invitationMarker !== invitation.id)
        throw accountExists();
      try {
        const credentials = await web.provider.password(email, dto.password);
        await web.provider.signOut(credentials.accessToken);
      } catch {
        throw currentPasswordInvalid();
      }
      userId = account.id;
    } else if (created.outcome === 'rejected') throw passwordRejected();
    else throw ceremonyUnavailable();

    const result = await this.acceptance.acceptInvitation(
      { sub: userId, email },
      { invitationToken: dto.token },
    );
    if (result.success) return { accepted: true };
    if (created.outcome === 'created' && !(await admin.deleteUser(userId)))
      this.logger.warn('Account created for a failed acceptance was kept');
    throw SPENT.has(result.error ?? '')
      ? linkInvalid()
      : invitationUnavailable(
          result.error ?? 'Invitation could not be accepted',
        );
  }
}
