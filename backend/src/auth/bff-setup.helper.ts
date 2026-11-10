import {
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { AcceptInvitationDto } from '../onboarding/dto/accept-invitation.dto';
import type { OnboardingInvitationAcceptanceService } from '../onboarding/onboarding-invitation-acceptance.service';
import type { BffSessionStore } from './bff-session.store';
import { boundedString } from './bff-provider-exchange.helper';

/** bcrypt, which the provider uses, reads at most 72 bytes of a password. */
const MAX_PASSWORD_BYTES = 72;
const MAX_TOKEN = 255;
const MAX_PASSWORD_INPUT = 1024;

/** Identity-opaque: every refusal is this one body, whatever the cause. */
const refused = () => new BadRequestException('Setup could not be completed');
const unavailable = () =>
  new ServiceUnavailableException('Identity provider is unavailable');

/** Ports the setup ceremony needs; built from Prisma/Supabase by the runtime. */
export interface BffCeremonyDeps {
  invitations: { emailFor(token: string): Promise<string | null> };
  users: { idFor(email: string): Promise<string | null> };
  acceptance: Pick<OnboardingInvitationAcceptanceService, 'acceptInvitation'>;
  admin: { setPassword(userId: string, password: string): Promise<void> };
}

/**
 * Invitation setup (BP-IDENTITY-RECOVERY-001, FR-003, ADR-005). Order is the
 * safety property: the invitation is claimed (single use, expiry, email and
 * inviter role ceiling are re-checked inside the acceptance transaction)
 * BEFORE the provider password changes, so a refused link never alters a
 * credential. It establishes no session; the user signs in afterwards.
 */
export class BffSetupLifecycle {
  constructor(
    private readonly deps: BffCeremonyDeps,
    private readonly store: Pick<BffSessionStore, 'revokeAll'>,
  ) {}

  async complete(invitationToken: string, password: string): Promise<void> {
    if (
      !boundedString(invitationToken, MAX_TOKEN) ||
      !boundedString(password, MAX_PASSWORD_INPUT) ||
      Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES
    )
      throw refused();

    const email = await this.deps.invitations
      .emailFor(invitationToken)
      .catch(() => {
        throw unavailable();
      });
    if (email === null) throw refused();

    const userId = await this.deps.users.idFor(email).catch(() => {
      throw unavailable();
    });
    if (userId === null) throw refused();

    const dto: AcceptInvitationDto = { invitationToken };
    const outcome = await this.deps.acceptance.acceptInvitation(
      { sub: userId, email },
      dto,
    );
    if (outcome.success !== true) throw refused();

    await this.deps.admin.setPassword(userId, password);
    // Existing BFF sessions of the account end with the credential change.
    await this.store.revokeAll(userId);
  }
}
