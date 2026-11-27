import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { featurePhonePresence } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import { TertiaryFeaturePhoneCheckInDto } from './dto/tertiary-feature-phone.dto';
import {
  FEATURE_PHONE_PROVIDER_ADAPTERS,
  type FeaturePhoneProviderAdapter,
} from './tertiary-feature-phone.adapter';
import { isUniqueViolation } from './attendance-intent.helper';
import { withTertiarySchema } from './tertiary-attendance-decisions.helper';

function disabled(): DomainException {
  return new DomainException(
    ErrorCode.TERTIARY_ATTENDANCE_OPERATION_DISABLED,
    'This operation is not enabled',
  );
}

/**
 * FR-009 / US-86.8: SMS and USSD check-in are evidence only and never borrow
 * native roster authority. An unknown provider, an unauthenticated webhook or
 * a message the adapter cannot bind to a tenant and school is the disabled
 * response (no existence leak). A bound message is recorded once per replay
 * key as EVIDENCE_ONLY or DENIED; it never writes an attendance mark.
 */
@Injectable()
export class TertiaryFeaturePhoneService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(FEATURE_PHONE_PROVIDER_ADAPTERS)
    private readonly adapters: FeaturePhoneProviderAdapter[],
  ) {}

  receive(
    provider: string,
    headers: Record<string, string | string[] | undefined>,
    dto: TertiaryFeaturePhoneCheckInDto,
  ) {
    return withTertiarySchema(async () => {
      const adapter = this.adapters.find((a) => a.provider === provider);
      if (!adapter) throw disabled();
      const verdict = await adapter.verify({ provider, headers, body: dto });
      if (
        !verdict.authenticated ||
        !verdict.tenantId ||
        !verdict.organizationId ||
        !verdict.providerAccountRef
      ) {
        throw disabled();
      }
      const scope = {
        tenant_id: verdict.tenantId,
        organization_id: verdict.organizationId,
      };
      const seen = await this.prisma.feature_phone_checkins.findFirst({
        where: { ...scope, provider, replay_key: dto.replay_key },
        select: { id: true },
      });
      const presence = featurePhonePresence({
        channel: dto.channel,
        providerAuthenticated: verdict.authenticated,
        providerAccountBound: verdict.accountBound,
        costAuthorityCurrent: verdict.costAuthorityCurrent,
        identityBound: verdict.identityBindingRef !== null,
        simSwapDetected: verdict.simSwapDetected,
        replayKeySeen: seen !== null,
        disclosureCurrent: verdict.disclosureCurrent,
      });
      if (seen) return { admitted: false, creates_presence: false as const };
      try {
        await this.prisma.feature_phone_checkins.create({
          data: {
            ...scope,
            channel: dto.channel,
            provider,
            provider_account_ref: verdict.providerAccountRef,
            identity_binding_ref: verdict.identityBindingRef,
            session_ref: dto.session_ref ?? null,
            replay_key: dto.replay_key,
            outcome: presence.admitted ? 'EVIDENCE_ONLY' : 'DENIED',
            denial_code: presence.admitted ? null : presence.denial,
          },
          select: { id: true },
        });
      } catch (error) {
        // A concurrent duplicate of the same provider message: replay, no effect.
        if (!isUniqueViolation(error)) throw error;
        return { admitted: false, creates_presence: false as const };
      }
      return { admitted: presence.admitted, creates_presence: false as const };
    });
  }
}
