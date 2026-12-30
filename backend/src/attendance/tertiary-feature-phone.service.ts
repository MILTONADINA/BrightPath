import {
  SCHOOL_STANDING,
  type SchoolStanding,
} from '../school-standing/school-standing.service';
import { Inject, Optional, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { featurePhonePresence } from '../common/graph-tertiary-attendance-decisions-policy-helper';
import { TertiaryFeaturePhoneCheckInDto } from './dto/tertiary-feature-phone.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { machineRefused } from '../common/machine-refusal.helper';
import {
  FEATURE_PHONE_PROVIDER_ADAPTERS,
  type FeaturePhoneProviderAdapter,
} from './tertiary-feature-phone.adapter';
import { isUniqueViolation } from './attendance-intent.helper';
import { withTertiarySchema } from './tertiary-attendance-decisions.helper';

/**
 * FR-009 / US-86.8: SMS and USSD check-in are evidence only and never borrow
 * native roster authority. An unknown provider, an unauthenticated webhook or
 * a message the adapter cannot bind to a tenant and school gets the generic
 * machine refusal (no existence leak). A bound message is recorded once per replay
 * key as EVIDENCE_ONLY or DENIED; it never writes an attendance mark.
 */
@Injectable()
export class TertiaryFeaturePhoneService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(FEATURE_PHONE_PROVIDER_ADAPTERS)
    private readonly adapters: FeaturePhoneProviderAdapter[],
    @Optional()
    @Inject(SCHOOL_STANDING)
    private readonly standing?: SchoolStanding,
  ) {}

  async receive(
    provider: string,
    headers: Record<string, string | string[] | undefined>,
    rawBody: unknown,
  ) {
    const adapter = this.adapters.find((a) => a.provider === provider);
    if (!adapter || !Buffer.isBuffer(rawBody) || rawBody.length > 65_536)
      throw machineRefused();
    let authenticated = false;
    try {
      authenticated = await adapter.authenticate({
        provider,
        headers,
        rawBody,
      });
    } catch {
      throw machineRefused();
    }
    if (!authenticated) throw machineRefused();
    let dto: TertiaryFeaturePhoneCheckInDto;
    try {
      const parsed: unknown = JSON.parse(rawBody.toString('utf8'));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
        throw machineRefused();
      dto = plainToInstance(TertiaryFeaturePhoneCheckInDto, parsed);
      if (
        (await validate(dto, { whitelist: true, forbidNonWhitelisted: true }))
          .length
      )
        throw machineRefused();
    } catch {
      throw machineRefused();
    }
    return withTertiarySchema(async () => {
      const verdict = await adapter.verify({ provider, headers, body: dto });
      if (
        !verdict.authenticated ||
        !verdict.tenantId ||
        !verdict.organizationId ||
        !verdict.providerAccountRef
      ) {
        throw machineRefused();
      }
      await this.standing?.requireSystemWrite(verdict.tenantId);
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
