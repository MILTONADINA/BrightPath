import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { lifecycleRequestDigest } from '../../tenancy-lifecycle/tenancy-lifecycle-intent.helper';
import { TENANT_DOMAIN_PROOF, type DomainProofPort } from './domain-proof.port';
import {
  expiredBefore,
  domainOperationDisabled,
  domainProofInvalid,
  projectDomainClaim,
  storeFirstChallenge,
} from './domain-claim.helper';
import {
  locked,
  readRotatePreInTx,
  readVerifyPreInTx,
  removeDomainClaimInTx,
  requestDomainClaimInTx,
  rotateDomainClaimInTx,
  verifyDomainClaimInTx,
} from './domain-claim-write.helper';
import type {
  TenancyLifecycleDomainClaimResponseDto as ClaimView,
  TenancyLifecycleRemoveDomainDto,
  TenancyLifecycleRequestDomainClaimDto,
  TenancyLifecycleRotateDomainDto,
  TenancyLifecycleVerifyDomainDto,
} from './dto/domain-claim.dto';

/**
 * BP-TENANT-DOMAIN-VERIFY-001 (feature 36 FR-021). A domain binds only through
 * the exact outstanding provider challenge; stale or replayed proof, a swapped
 * tenant or claim and conflicting ownership are refused with one code.
 * Provider calls run outside the transaction; the bind re-reads under the
 * domain lock. Verification writes the claim only (no tenant, session,
 * membership or routing authority). Removal is the audited loss/recovery path
 * and works even with no provider configured.
 */
@Injectable()
export class DomainClaimService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(TENANT_DOMAIN_PROOF) private readonly proof: DomainProofPort,
  ) {}

  async list(tenantId: string, cursor?: string) {
    const rows = await this.prisma.tenant_domain_claims.findMany({
      where: {
        tenant_id: tenantId,
        ...(cursor ? { id: { gt: cursor } } : {}),
        OR: [
          { state: 'verified' },
          { state: 'pending', created_at: { gt: expiredBefore() } },
        ],
      },
      orderBy: { id: 'asc' },
      take: 21, // 20 claims and one lookahead, never silently truncate.
    });
    return {
      pagination: 'LIVE_KEYSET' as const,
      items: rows.slice(0, 20).map(projectDomainClaim),
      next_cursor: rows.length > 20 ? rows[19].id : null,
    };
  }

  private assertConfigured(): void {
    if (!this.proof.isConfigured()) throw domainOperationDisabled();
  }

  async request(
    tenantId: string,
    actorUserId: string,
    dto: TenancyLifecycleRequestDomainClaimDto,
  ): Promise<ClaimView> {
    this.assertConfigured();
    const digest = lifecycleRequestDigest('TENANT_DOMAIN_REQUEST', {
      tenant_id: tenantId,
      domain: dto.domain,
    });
    const row = await locked(this.prisma, tenantId, dto.intent_id, (tx) =>
      requestDomainClaimInTx(tx, tenantId, actorUserId, dto, digest),
    );
    if (row.challenge_ref !== null || row.state !== 'pending')
      return projectDomainClaim(row);
    // A provider failure leaves a pending claim without a challenge; `rotate` recovers it.
    const challenge = await this.proof.issueChallenge({
      tenantId,
      claimId: row.id,
      domain: row.domain,
    });
    return this.prisma.$transaction((tx) =>
      storeFirstChallenge(tx, tenantId, row.id, challenge),
    );
  }

  async verify(
    tenantId: string,
    claimId: string,
    actorUserId: string,
    dto: TenancyLifecycleVerifyDomainDto,
    now = new Date(),
  ): Promise<ClaimView> {
    this.assertConfigured();
    const digest = lifecycleRequestDigest('TENANT_DOMAIN_VERIFY', {
      tenant_id: tenantId,
      claim_id: claimId,
      challenge_ref: dto.challenge_ref,
    });
    const pre = await this.prisma.$transaction((tx) =>
      readVerifyPreInTx(tx, tenantId, claimId, dto, digest, now),
    );
    if (pre.replay) return projectDomainClaim(pre.claim);
    const observation = await this.proof.observe({
      tenantId,
      claimId,
      domain: pre.claim.domain,
      challengeRef: dto.challenge_ref,
    });
    return locked(this.prisma, tenantId, dto.intent_id, (tx) =>
      verifyDomainClaimInTx(
        tx,
        tenantId,
        claimId,
        actorUserId,
        dto,
        digest,
        pre,
        observation,
        now,
      ),
    );
  }

  async rotate(
    tenantId: string,
    claimId: string,
    actorUserId: string,
    dto: TenancyLifecycleRotateDomainDto,
  ): Promise<ClaimView> {
    this.assertConfigured();
    const digest = lifecycleRequestDigest('TENANT_DOMAIN_ROTATE', {
      tenant_id: tenantId,
      claim_id: claimId,
    });
    const pre = await this.prisma.$transaction((tx) =>
      readRotatePreInTx(tx, tenantId, claimId, dto, digest),
    );
    if (pre.replay) return projectDomainClaim(pre.claim);
    // Only an unverified claim's challenge rotates; a bound domain changes
    // only through removal and a fresh claim (no silent rebind).
    if (pre.claim.state !== 'pending') throw domainProofInvalid();
    const challenge = await this.proof.issueChallenge({
      tenantId,
      claimId,
      domain: pre.claim.domain,
    });
    return locked(this.prisma, tenantId, dto.intent_id, (tx) =>
      rotateDomainClaimInTx(
        tx,
        tenantId,
        claimId,
        actorUserId,
        dto,
        digest,
        pre,
        challenge,
      ),
    );
  }

  async remove(
    tenantId: string,
    claimId: string,
    actorUserId: string,
    dto: TenancyLifecycleRemoveDomainDto,
    now = new Date(),
  ): Promise<ClaimView> {
    const digest = lifecycleRequestDigest('TENANT_DOMAIN_REMOVE', {
      tenant_id: tenantId,
      claim_id: claimId,
      reason: dto.reason,
    });
    const result = await locked(this.prisma, tenantId, dto.intent_id, (tx) =>
      removeDomainClaimInTx(
        tx,
        tenantId,
        claimId,
        actorUserId,
        dto,
        digest,
        now,
      ),
    );
    if (result.removed && this.proof.isConfigured()) {
      const { domain, challenge_ref: challengeRef } = result.row;
      await this.proof
        .withdraw({ tenantId, claimId, domain, challengeRef })
        .catch(() => undefined);
    }
    return projectDomainClaim(result.row);
  }
}
