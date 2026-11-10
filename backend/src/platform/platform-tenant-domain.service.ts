import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DnsDomainProofReader } from './platform-tenant-domain-proof.reader';
import {
  issueDomainClaim,
  removeDomainClaim,
  verifyDomainClaim,
  type DomainClaimView,
} from './platform-tenant-domain-claim.helper';

/** feature-36 FR-021 (BP-TENANT-DOMAIN-VERIFY-001): claim, verify and remove. */
@Injectable()
export class PlatformTenantDomainService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly proof: DnsDomainProofReader,
  ) {}

  issue(
    tenantId: string,
    input: { domain: string; intentId: string; actorId: string | null },
  ): Promise<DomainClaimView> {
    return issueDomainClaim(this.prisma, {
      ...input,
      tenantId,
      now: new Date(),
    });
  }

  verify(tenantId: string, claimId: string): Promise<DomainClaimView | null> {
    return verifyDomainClaim(this.prisma, this.proof, {
      tenantId,
      claimId,
      now: new Date(),
    });
  }

  remove(tenantId: string, claimId: string): Promise<DomainClaimView | null> {
    return removeDomainClaim(this.prisma, {
      tenantId,
      claimId,
      now: new Date(),
    });
  }
}
