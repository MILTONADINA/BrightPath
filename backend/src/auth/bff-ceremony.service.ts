import { Inject, Injectable, Optional } from '@nestjs/common';
import type { Request, Response } from 'express';
import { TransactionalMailService } from '../transactional-mail/transactional-mail.service';
import { BffCeremonyRuntime } from './bff-ceremony.runtime';
import type { BffCeremonyComponents } from './bff-ceremony.runtime';
import {
  changeSessionPassword,
  cookieSession,
  recordStepUp,
} from './bff-ceremony-credential.helper';
import { ceremonyUnavailable } from './bff-ceremony-errors.helper';
import { redeemCredentialChallenge } from './bff-ceremony-redeem.helper';
import { issueRecoveryLink } from './bff-ceremony-recovery.helper';
import { BFF_PRIVATE_HEADERS } from './bff-http-policy.helper';
import { BFF_CLOCK, BffWebSessionService } from './bff-web-session.service';
import type {
  BffAcceptedResponseDto,
  BffCredentialRedemptionDto,
  BffPasswordChangeDto,
  BffPasswordChangeResponseDto,
  BffReauthDto,
  BffReauthResponseDto,
  BffRecoveryRequestDto,
} from './dto/bff-ceremony.dto';

type HttpRequest = Pick<Request, 'headers' | 'rawHeaders' | 'method'>;
type HttpResponse = Pick<Response, 'set' | 'append'>;

/**
 * INV-SEC-030: the portal identity ceremonies beyond the five session
 * transitions. Every method sets the private no-store headers first. The
 * link-redeeming ceremonies (recovery, setup) apply the exact Origin and Fetch
 * Metadata ceremony policy and never treat a presented cookie as authority;
 * step-up and password change are ordinary cookie-authenticated requests that
 * also prove the current password. Any provider or storage detail stays
 * inside; the answers are the stable codes of bff-ceremony-errors.helper.
 */
@Injectable()
export class BffCeremonyService {
  private readonly now: () => number;

  constructor(
    private readonly ceremonies: BffCeremonyRuntime,
    private readonly sessions: BffWebSessionService,
    private readonly mail: TransactionalMailService,
    @Optional() @Inject(BFF_CLOCK) now?: () => number,
  ) {
    this.now = now ?? Date.now;
  }

  private components(response: HttpResponse): BffCeremonyComponents {
    response.set(BFF_PRIVATE_HEADERS);
    const components = this.ceremonies.components;
    if (components === null) throw ceremonyUnavailable();
    return components;
  }

  /** Public ceremony intake: exact Origin and Fetch Metadata, no Authorization, JSON writes. */
  private publicCeremony(
    request: HttpRequest,
    response: HttpResponse,
  ): BffCeremonyComponents {
    const components = this.components(response);
    components.web.policy.assertCeremonyRequest(request);
    return components;
  }

  async requestRecovery(
    request: HttpRequest,
    response: HttpResponse,
    dto: BffRecoveryRequestDto,
  ): Promise<BffAcceptedResponseDto> {
    const components = this.publicCeremony(request, response);
    await issueRecoveryLink(components, this.mail, dto.email, this.now);
    return { accepted: true };
  }

  completeRecovery(
    request: HttpRequest,
    response: HttpResponse,
    dto: BffCredentialRedemptionDto,
  ): Promise<void> {
    return redeemCredentialChallenge(
      this.publicCeremony(request, response),
      this.mail,
      'recovery',
      dto.token,
      dto.password,
    );
  }

  completeSetup(
    request: HttpRequest,
    response: HttpResponse,
    dto: BffCredentialRedemptionDto,
  ): Promise<void> {
    return redeemCredentialChallenge(
      this.publicCeremony(request, response),
      this.mail,
      'account_setup',
      dto.token,
      dto.password,
    );
  }

  async reauth(
    request: HttpRequest,
    response: HttpResponse,
    dto: BffReauthDto,
  ): Promise<BffReauthResponseDto> {
    const components = this.components(response);
    const session = await cookieSession(components, request);
    return recordStepUp(components, session, dto.password, this.now);
  }

  async changePassword(
    request: HttpRequest,
    response: HttpResponse,
    dto: BffPasswordChangeDto,
  ): Promise<BffPasswordChangeResponseDto> {
    const components = this.components(response);
    const session = await cookieSession(components, request);
    const replacement = await changeSessionPassword(
      components,
      this.mail,
      session,
      dto,
    );
    if (replacement === null) {
      // The password changed but the replacement session was not minted: the
      // old cookie is already revoked, so clear it and send the user to sign in.
      response.append('Set-Cookie', components.web.policy.clearCookie());
      return { passwordChanged: true, session: null };
    }
    return {
      passwordChanged: true,
      session: this.sessions.issueSession(
        response,
        components.web,
        replacement,
      ),
    };
  }
}
