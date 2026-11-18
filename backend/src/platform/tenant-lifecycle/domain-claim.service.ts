import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import {
  isUniqueViolation,
  lifecycleRequestDigest,
} from '../../tenancy-lifecycle/tenancy-lifecycle-intent.helper';
import { readClaimReplay, recordClaimTransition } from './claim-event.helper';
import { lockClaimKey } from './slug-claim.helper';
import { TENANT_DOMAIN_PROOF, type DomainProofPort } from './domain-proof.port';
import {
  assertChallengeOutstanding,
  assertObservationBinds,
  casDomainClaim,
  challengeData,
  domainOperationDisabled,
  domainProofInvalid,
  projectDomainClaim,
  readOwnDomainClaim,
  storeFirstChallenge,
} from './domain-claim.helper';
import type {
  TenancyLifecycleDomainClaimResponseDto as ClaimView,
  TenancyLifecycleRemoveDomainDto,
  TenancyLifecycleRequestDomainClaimDto,
  TenancyLifecycleRotateDomainDto,
  TenancyLifecycleVerifyDomainDto,
} from './dto/domain-claim.dto';

type Tx = Prisma.TransactionClient;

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

  private locked<T>(tenantId: string, intentId: string, work: (tx: Tx) => Promise<T>) {
    return withNaturalKeyLock(this.prisma, 'tenant-claim-intent', [tenantId, intentId], work)
      .catch((error: unknown) => {
        if (isUniqueViolation(error)) throw domainProofInvalid();
        throw error;
      });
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
    const digest = lifecycleRequestDigest('TENANT_DOMAIN_REQUEST', { tenant_id: tenantId, domain: dto.domain });
    const row = await this.locked(tenantId, dto.intent_id, async (tx) => {
      await lockClaimKey(tx, 'tenant-domain', [dto.domain]);
      const replay = await readClaimReplay(tx, tenantId, dto.intent_id, digest);
      if (replay) return readOwnDomainClaim(tx, tenantId, replay.claim_id);
      const live = await tx.tenant_domain_claims.findFirst({
        where: { domain: dto.domain, state: { in: ['pending', 'verified'] } },
        select: { id: true },
      });
      if (live) throw domainProofInvalid();
      const created = await tx.tenant_domain_claims.create({
        data: { tenant_id: tenantId, domain: dto.domain, state: 'pending', claimed_by: actorUserId, version: 1 },
      });
      await recordClaimTransition(tx, {
        tenantId, actorUserId, kind: 'domain', claimId: created.id,
        transition: 'request', intentId: dto.intent_id, digest,
      });
      return created;
    });
    if (row.challenge_ref !== null || row.state !== 'pending') return projectDomainClaim(row);
    // A provider failure leaves a pending claim without a challenge; `rotate` recovers it.
    const challenge = await this.proof.issueChallenge({ tenantId, claimId: row.id, domain: row.domain });
    return this.prisma.$transaction((tx) => storeFirstChallenge(tx, tenantId, row.id, challenge));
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
      tenant_id: tenantId, claim_id: claimId, challenge_ref: dto.challenge_ref,
    });
    const pre = await this.prisma.$transaction(async (tx) => {
      const replay = await readClaimReplay(tx, tenantId, dto.intent_id, digest);
      const claim = await readOwnDomainClaim(tx, tenantId, claimId);
      if (!replay) assertChallengeOutstanding(claim, dto.challenge_ref, now);
      return { claim, replay: replay !== null };
    });
    if (pre.replay) return projectDomainClaim(pre.claim);
    const observation = await this.proof.observe({
      tenantId, claimId, domain: pre.claim.domain, challengeRef: dto.challenge_ref,
    });
    return this.locked(tenantId, dto.intent_id, async (tx) => {
      await lockClaimKey(tx, 'tenant-domain', [pre.claim.domain]);
      if (await readClaimReplay(tx, tenantId, dto.intent_id, digest)) {
        return projectDomainClaim(await readOwnDomainClaim(tx, tenantId, claimId));
      }
      const current = await readOwnDomainClaim(tx, tenantId, claimId);
      assertObservationBinds(current, dto.challenge_ref, observation, now);
      const owner = await tx.tenant_domain_claims.findFirst({
        where: { domain: current.domain, state: 'verified', id: { not: current.id } },
        select: { id: true },
      });
      if (owner) throw domainProofInvalid();
      const won = await casDomainClaim(tx, current, {
        state: 'verified', verified_at: now, proof_ref: observation.proof_ref,
      });
      if (!won) throw domainProofInvalid();
      await recordClaimTransition(tx, {
        tenantId, actorUserId, kind: 'domain', claimId,
        transition: 'verify', intentId: dto.intent_id, digest,
      });
      return projectDomainClaim(await readOwnDomainClaim(tx, tenantId, claimId));
    });
  }

  async rotate(
    tenantId: string,
    claimId: string,
    actorUserId: string,
    dto: TenancyLifecycleRotateDomainDto,
  ): Promise<ClaimView> {
    this.assertConfigured();
    const digest = lifecycleRequestDigest('TENANT_DOMAIN_ROTATE', { tenant_id: tenantId, claim_id: claimId });
    const pre = await this.prisma.$transaction(async (tx) => ({
      replay: await readClaimReplay(tx, tenantId, dto.intent_id, digest),
      claim: await readOwnDomainClaim(tx, tenantId, claimId),
    }));
    if (pre.replay) return projectDomainClaim(pre.claim);
    // Only an unverified claim's challenge rotates; a bound domain changes
    // only through removal and a fresh claim (no silent rebind).
    if (pre.claim.state !== 'pending') throw domainProofInvalid();
    const challenge = await this.proof.issueChallenge({ tenantId, claimId, domain: pre.claim.domain });
    return this.locked(tenantId, dto.intent_id, async (tx) => {
      if (await readClaimReplay(tx, tenantId, dto.intent_id, digest)) {
        return projectDomainClaim(await readOwnDomainClaim(tx, tenantId, claimId));
      }
      const current = await readOwnDomainClaim(tx, tenantId, claimId);
      if (current.version !== pre.claim.version || !(await casDomainClaim(tx, current, challengeData(challenge)))) {
        throw domainProofInvalid();
      }
      await recordClaimTransition(tx, {
        tenantId, actorUserId, kind: 'domain', claimId,
        transition: 'rotate', intentId: dto.intent_id, digest,
      });
      return projectDomainClaim(await readOwnDomainClaim(tx, tenantId, claimId));
    });
  }

  async remove(
    tenantId: string,
    claimId: string,
    actorUserId: string,
    dto: TenancyLifecycleRemoveDomainDto,
    now = new Date(),
  ): Promise<ClaimView> {
    const digest = lifecycleRequestDigest('TENANT_DOMAIN_REMOVE', {
      tenant_id: tenantId, claim_id: claimId, reason: dto.reason,
    });
    const result = await this.locked(tenantId, dto.intent_id, async (tx) => {
      const replay = await readClaimReplay(tx, tenantId, dto.intent_id, digest);
      const current = await readOwnDomainClaim(tx, tenantId, claimId);
      if (replay || current.state === 'removed') return { row: current, removed: false };
      if (!(await casDomainClaim(tx, current, { state: 'removed', removed_at: now, removal_reason: dto.reason }))) {
        return { row: await readOwnDomainClaim(tx, tenantId, claimId), removed: false };
      }
      await recordClaimTransition(tx, {
        tenantId, actorUserId, kind: 'domain', claimId,
        transition: 'remove', intentId: dto.intent_id, digest,
      });
      return { row: await readOwnDomainClaim(tx, tenantId, claimId), removed: true };
    });
    if (result.removed && this.proof.isConfigured()) {
      const { domain, challenge_ref: challengeRef } = result.row;
      await this.proof.withdraw({ tenantId, claimId, domain, challengeRef }).catch(() => undefined);
    }
    return projectDomainClaim(result.row);
  }
}
