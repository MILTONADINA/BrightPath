import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { IssuerStatus } from './tertiary-graduation-rules.helper';

/**
 * Provider adapters for the two real-world effects of this lane. Neither has a
 * live implementation: issuer signing keys belong to the approved key custody
 * (ADR-007, issuer-custody decision open) and no notification provider is
 * enabled. The defaults refuse with a coded error, so no certificate is signed
 * and no invitation is sent until an approved adapter is bound to these tokens.
 */
export const TERTIARY_ISSUER_SIGNER = Symbol('TERTIARY_ISSUER_SIGNER');
export const TERTIARY_INVITATION_DISPATCHER = Symbol(
  'TERTIARY_INVITATION_DISPATCHER',
);

export interface TertiaryIssuerSigner {
  /** Reference of the issuer evidence (key identity) every signature is made under. */
  issuerRef(): Promise<string>;
  /** Sign the content digest. */
  sign(digest: string): Promise<string>;
  /** Current standing of the issuer evidence behind a stored signature. */
  assess(
    digest: string,
    signature: string,
    issuerRef: string,
  ): Promise<IssuerStatus>;
}

export interface TertiaryInvitationMessage {
  invitation_id: string;
  channel: string;
  purpose: string;
  recipient_kind: string;
  recipient_ref: string;
}

export interface TertiaryInvitationDispatcher {
  send(message: TertiaryInvitationMessage): Promise<void>;
}

@Injectable()
export class UnconfiguredIssuerSigner implements TertiaryIssuerSigner {
  async issuerRef(): Promise<never> {
    return this.sign();
  }

  async sign(): Promise<never> {
    throw new DomainException(
      ErrorCode.TERTIARY_ISSUER_UNCONFIGURED,
      'No approved certificate issuer is configured',
    );
  }

  async assess(): Promise<IssuerStatus> {
    return 'unknown';
  }
}

@Injectable()
export class UnconfiguredInvitationDispatcher implements TertiaryInvitationDispatcher {
  async send(): Promise<never> {
    throw new DomainException(
      ErrorCode.TERTIARY_PROVIDER_UNCONFIGURED,
      'No approved invitation channel is configured',
    );
  }
}
