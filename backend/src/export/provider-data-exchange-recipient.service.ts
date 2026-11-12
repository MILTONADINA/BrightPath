import { Injectable } from '@nestjs/common';
import {
  PROVIDER_DATA_EXCHANGE_CAPABILITIES as CAP,
  assertProviderDataExchangeCapability,
} from '../common/capabilities/provider-data-exchange.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveActorCapabilityOrganizationId } from '../common/organization-tenant-guard';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderDataExchangeRegisterRecipientDto } from './dto/provider-data-exchange.dto';
import {
  assertSameIntent,
  canonicalJson,
  isUniqueViolation,
  recipientAddressHash,
  writeExchangeAudit,
} from './provider-data-exchange.helper';

/** Spec: at most 20 verification attempts per tenant per day. */
export const RECIPIENT_VERIFICATION_DAILY_LIMIT = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

export const RECIPIENT_SELECT = {
  id: true,
  display_name: true,
  channel: true,
  address_hash: true,
  purposes: true,
  verification_state: true,
  verified_at: true,
  expires_at: true,
  created_at: true,
} as const;

type RecipientRow = {
  id: string;
  display_name: string;
  channel: string;
  address_hash: string;
  purposes: string[];
  verification_state: string;
  verified_at: Date | null;
  expires_at: Date | null;
  created_at: Date;
};

export function toRecipientView(r: RecipientRow) {
  return {
    id: r.id,
    display_name: r.display_name,
    channel: r.channel,
    purposes: r.purposes,
    verification_state: r.verification_state,
    verified_at: r.verified_at?.toISOString() ?? null,
    expires_at: r.expires_at?.toISOString() ?? null,
    created_at: r.created_at.toISOString(),
  };
}

function recipientDigest(r: {
  display_name: string;
  channel: string;
  address_hash: string;
  purposes: string[];
}): string {
  return canonicalJson({
    display_name: r.display_name.trim(),
    channel: r.channel,
    address_hash: r.address_hash,
    purposes: [...r.purposes].sort(),
  });
}

/**
 * FR-004: a recipient is a tenant- and school-scoped record that starts
 * `pending`. It cannot receive any data until verified for the purpose and
 * unexpired. How verification evidence is collected and approved (channel,
 * separation of duties) is not specified, so no route verifies a recipient:
 * every registered recipient stays unverified (fail closed).
 */
@Injectable()
export class ProviderDataExchangeRecipientService {
  constructor(private readonly prisma: PrismaService) {}

  async register(
    actorId: string,
    tenantId: string,
    roles: string[],
    dto: ProviderDataExchangeRegisterRecipientDto,
  ) {
    assertProviderDataExchangeCapability(roles, CAP.RECIPIENT_MANAGE);
    const organizationId = await resolveActorCapabilityOrganizationId(
      this.prisma,
      tenantId,
      actorId,
      roles,
    );
    const scope = { tenant_id: tenantId, organization_id: organizationId };
    const addressHash = recipientAddressHash(dto.address);
    const presented = recipientDigest({ ...dto, address_hash: addressHash });
    const replay = async () => {
      const prior = await this.prisma.external_recipients.findFirst({
        where: { ...scope, intent_id: dto.intent_id },
        select: RECIPIENT_SELECT,
      });
      if (!prior) return null;
      assertSameIntent(recipientDigest(prior), presented);
      return toRecipientView(prior);
    };
    const replayed = await replay();
    if (replayed) return replayed;

    const attemptsToday = await this.prisma.external_recipients.count({
      where: { ...scope, created_at: { gte: new Date(Date.now() - DAY_MS) } },
    });
    if (attemptsToday >= RECIPIENT_VERIFICATION_DAILY_LIMIT) {
      throw new DomainException(
        ErrorCode.EXCHANGE_RECIPIENT_VERIFICATION_LIMIT,
        'Recipient verification limit reached for today',
      );
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.external_recipients.create({
          data: {
            ...scope,
            intent_id: dto.intent_id,
            display_name: dto.display_name.trim(),
            channel: dto.channel,
            address_hash: addressHash,
            purposes: dto.purposes,
            created_by: actorId,
          },
          select: RECIPIENT_SELECT,
        });
        await writeExchangeAudit(tx, {
          tenantId,
          organizationId,
          actorId,
          action: 'exchange.recipient.registered',
          resourceType: 'external_recipient',
          resourceId: row.id,
          outcome: 'success',
          facts: { channel: dto.channel, purpose_count: dto.purposes.length },
        });
        return toRecipientView(row);
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const winner = await replay();
      if (winner) return winner;
      // Same address already registered under another intent: never a second record.
      throw new DomainException(
        ErrorCode.EXCHANGE_RECIPIENT_ALREADY_REGISTERED,
        'This destination is already registered',
      );
    }
  }
}
