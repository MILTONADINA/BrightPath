import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CLIENT_CLAIM_KINDS,
  claimAuthority,
  type ClientClaimKind,
} from '../common/graph-security-keys-supply-chain-policy-helper';

/** Server-derived scope; a client never supplies it. */
export interface ClientClaimScope {
  tenantId: string;
  organizationId: string;
}

export interface ClientClaimInput {
  device_ref: string;
  claim_kind: ClientClaimKind;
  value: string;
}

/**
 * Feature 80 FR-019: native device, presence, distribution and TLS-failure
 * assertions are telemetry-class data. They are recorded under the caller's
 * server-derived tenant and school, are never read by an authorization
 * decision, and the recording result states that no authority, telemetry
 * permission or availability was granted. TLS failures are recorded by class
 * only (no host, chain or certificate detail).
 *
 * No HTTP route records claims yet: the spec names none (open question), so
 * this service is the only write path and stays unrouted.
 */
@Injectable()
export class ClientClaimsService {
  constructor(private readonly prisma: PrismaService) {}

  async record(scope: ClientClaimScope, input: ClientClaimInput) {
    if (!(CLIENT_CLAIM_KINDS as readonly string[]).includes(input.claim_kind))
      throw new Error('unknown claim kind');
    const value = input.value.slice(0, 64);
    await this.prisma.client_claims.create({
      data: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        device_ref: input.device_ref.slice(0, 128),
        claim_kind: input.claim_kind,
        value,
      },
    });
    return claimAuthority(input.claim_kind, value);
  }

  /** Bounded, scoped read for telemetry review; never an authorization input. */
  async recent(scope: ClientClaimScope, limit = 25) {
    return this.prisma.client_claims.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
      orderBy: [{ received_at: 'desc' }, { id: 'desc' }],
      take: Math.min(Math.max(1, Math.trunc(limit)), 100),
      select: {
        id: true,
        device_ref: true,
        claim_kind: true,
        value: true,
        received_at: true,
      },
    });
  }
}
