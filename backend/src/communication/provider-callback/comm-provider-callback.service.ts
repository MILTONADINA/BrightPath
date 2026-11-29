import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { CommProviderCallbackResponseDto } from '../dto/comm-provider-callback.dto';
import { parseVerifiedCommProviderCallbackBody } from './comm-provider-callback-body.helper';
import {
  COMM_PROVIDER_STATUS_VERIFIERS,
  type CommProviderStatusVerifierRegistry,
  type ProviderCallbackInput,
  type VerifiedProviderStatus,
} from './comm-provider-status-verifier';
import {
  applyVerifiedProviderStatus,
  ProviderStatusCasLost,
} from './comm-provider-status-apply.helper';

export const COMM_PROVIDER_CALLBACK_UNVERIFIED =
  'COMM_PROVIDER_CALLBACK_UNVERIFIED';
export const COMM_PROVIDER_STATUS_CONFLICT = 'COMM_PROVIDER_STATUS_CONFLICT';

/** Bounded reason categories for comm_provider_callback_rejected_total{reason}. */
export type ProviderCallbackRejection =
  | 'no_verifier'
  | 'no_raw_body'
  | 'signature_or_account'
  | 'verifier_error'
  | 'invalid_payload';

/**
 * features/feature-09 FR-013 (BP-COMMS-PROVIDER-CHANNEL-001). Receives one provider
 * status on the authenticated internal route. Authority is the provider's signature
 * over the raw bytes plus account provenance, checked by the named provider's
 * verifier; with no verifier configured (the default) every callback is refused.
 * Order (features/feature-55 FR-002): the signature is checked over the raw bytes
 * first; only a verified body is parsed and DTO-validated, and every refusal is the
 * same COMM_PROVIDER_CALLBACK_UNVERIFIED whichever check failed. A
 * verified status is applied once (replay-protected), and only it can resolve an
 * indeterminate operation: this service never sends, so it can never resend.
 * Logs carry only the provider key and a reason category, never payload values.
 */
@Injectable()
export class CommProviderCallbackService {
  private readonly logger = new Logger(CommProviderCallbackService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_PROVIDER_STATUS_VERIFIERS)
    private readonly verifiers: CommProviderStatusVerifierRegistry,
  ) {}

  async receive(
    provider: string,
    rawBody: unknown,
    headers: ProviderCallbackInput['headers'],
  ): Promise<CommProviderCallbackResponseDto> {
    const verifier = this.verifiers.forProvider(provider);
    if (!verifier) return this.refuse(provider, 'no_verifier');
    if (!Buffer.isBuffer(rawBody) || rawBody.length === 0) {
      return this.refuse(provider, 'no_raw_body');
    }
    let signed: boolean;
    try {
      signed = await verifier.verifySignature({ rawBody, headers });
    } catch {
      return this.refuse(provider, 'verifier_error');
    }
    if (!signed) return this.refuse(provider, 'signature_or_account');
    // Only now may the bytes be read: they are the provider's, unaltered.
    const body = parseVerifiedCommProviderCallbackBody(rawBody);
    if (!body) return this.refuse(provider, 'invalid_payload');
    let status: VerifiedProviderStatus | null;
    try {
      status = verifier.attribute(body);
    } catch {
      return this.refuse(provider, 'verifier_error');
    }
    if (
      !status ||
      status.provider !== provider ||
      Number.isNaN(status.occurredAt.getTime())
    ) {
      return this.refuse(provider, 'signature_or_account');
    }
    try {
      const outcome = await applyVerifiedProviderStatus(
        this.prisma,
        status,
        verifier.supportsDeliveryReports,
        new Date(),
      );
      return { outcome };
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        return { outcome: 'replayed' };
      }
      if (err instanceof ProviderStatusCasLost) {
        // The operation changed under us; the provider retries and the retry is
        // decided against the new state. Nothing was committed.
        throw new ConflictException(COMM_PROVIDER_STATUS_CONFLICT);
      }
      throw err;
    }
  }

  private refuse(provider: string, reason: ProviderCallbackRejection): never {
    this.logger.warn(
      `comm_provider_callback_rejected provider=${provider} reason=${reason}`,
    );
    throw new UnauthorizedException(COMM_PROVIDER_CALLBACK_UNVERIFIED);
  }
}
