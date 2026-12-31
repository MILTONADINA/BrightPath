import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import { isUniqueViolation } from '../../tenancy-lifecycle/tenancy-lifecycle-intent.helper';
import { readClaimReplay, recordClaimTransition } from './claim-event.helper';
import { lockClaimKey } from './slug-claim.helper';
import type { DomainProofPort } from './domain-proof.port';
import {
  assertNotPlatformHost,
  assertPendingNotExpired,
  expiredBefore,
  MAX_PENDING_CLAIMS,
  assertChallengeOutstanding,
  assertObservationBinds,
  casDomainClaim,
  challengeData,
  domainProofInvalid,
  projectDomainClaim,
  readOwnDomainClaim,
} from './domain-claim.helper';
import type {
  TenancyLifecycleRemoveDomainDto,
  TenancyLifecycleRequestDomainClaimDto,
  TenancyLifecycleRotateDomainDto,
  TenancyLifecycleVerifyDomainDto,
} from './dto/domain-claim.dto';

type Tx = Prisma.TransactionClient;
type DomainClaimRow = Awaited<ReturnType<typeof readOwnDomainClaim>>;
type Observation = Awaited<ReturnType<DomainProofPort['observe']>>;
type Challenge = Awaited<ReturnType<DomainProofPort['issueChallenge']>>;

/** The claim-intent lock of DomainClaimService; a unique violation is the one refusal code. */
export function locked<T>(
  prisma: PrismaService,
  tenantId: string,
  intentId: string,
  work: (tx: Tx) => Promise<T>,
) {
  return withNaturalKeyLock(
    prisma,
    'tenant-claim-intent',
    [tenantId, intentId],
    work,
  ).catch((error: unknown) => {
    if (isUniqueViolation(error)) throw domainProofInvalid();
    throw error;
  });
}

/** The pre-provider read of DomainClaimService.verify. */
export async function readVerifyPreInTx(
  tx: Tx,
  tenantId: string,
  claimId: string,
  dto: TenancyLifecycleVerifyDomainDto,
  digest: string,
  now: Date,
) {
  const replay = await readClaimReplay(tx, tenantId, dto.intent_id, digest);
  const claim = await readOwnDomainClaim(tx, tenantId, claimId);
  if (!replay) assertChallengeOutstanding(claim, dto.challenge_ref, now);
  return { claim, replay: replay !== null };
}

/** The pre-provider read of DomainClaimService.rotate. */
export async function readRotatePreInTx(
  tx: Tx,
  tenantId: string,
  claimId: string,
  dto: TenancyLifecycleRotateDomainDto,
  digest: string,
) {
  const replay = await readClaimReplay(tx, tenantId, dto.intent_id, digest);
  const claim = await readOwnDomainClaim(tx, tenantId, claimId);
  if (!replay) assertPendingNotExpired(claim);
  return { replay, claim };
}

async function expirePendingClaims(
  tx: Tx,
  where: { domain: string } | { tenant_id: string },
) {
  const now = new Date();
  await tx.tenant_domain_claims.updateMany({
    where: {
      ...where,
      state: 'pending',
      created_at: { lte: expiredBefore(now) },
    },
    data: { state: 'removed', removed_at: now, removal_reason: 'expired' },
  });
}

/** The locked body of DomainClaimService.request. */
export async function requestDomainClaimInTx(
  tx: Tx,
  tenantId: string,
  actorUserId: string,
  dto: TenancyLifecycleRequestDomainClaimDto,
  digest: string,
) {
  // The school's lock serializes its pending count; then the name's.
  await lockClaimKey(tx, 'tenant-domain-school', [tenantId]);
  await lockClaimKey(tx, 'tenant-domain', [dto.domain]);
  const replay = await readClaimReplay(tx, tenantId, dto.intent_id, digest);
  if (replay) return readOwnDomainClaim(tx, tenantId, replay.claim_id);
  assertNotPlatformHost(dto.domain);
  await expirePendingClaims(tx, { domain: dto.domain });
  await expirePendingClaims(tx, { tenant_id: tenantId });
  const live = await tx.tenant_domain_claims.findFirst({
    where: { domain: dto.domain, state: { in: ['pending', 'verified'] } },
    select: { id: true },
  });
  if (live) throw domainProofInvalid();
  const pending = await tx.tenant_domain_claims.findMany({
    where: { tenant_id: tenantId, state: 'pending' },
    select: { id: true },
    take: MAX_PENDING_CLAIMS,
  });
  if (pending.length >= MAX_PENDING_CLAIMS)
    throw new DomainException(
      ErrorCode.DOMAIN_PROOF_INVALID,
      'A school holds at most five unverified domains; remove one first',
    );
  const created = await tx.tenant_domain_claims.create({
    data: {
      tenant_id: tenantId,
      domain: dto.domain,
      state: 'pending',
      claimed_by: actorUserId,
      version: 1,
    },
  });
  await recordClaimTransition(tx, {
    tenantId,
    actorUserId,
    kind: 'domain',
    claimId: created.id,
    transition: 'request',
    intentId: dto.intent_id,
    digest,
  });
  return created;
}

/** The locked bind of DomainClaimService.verify; re-reads under the domain lock. */
export async function verifyDomainClaimInTx(
  tx: Tx,
  tenantId: string,
  claimId: string,
  actorUserId: string,
  dto: TenancyLifecycleVerifyDomainDto,
  digest: string,
  pre: { claim: DomainClaimRow },
  observation: Observation,
  now: Date,
) {
  await lockClaimKey(tx, 'tenant-domain', [pre.claim.domain]);
  if (await readClaimReplay(tx, tenantId, dto.intent_id, digest)) {
    return projectDomainClaim(await readOwnDomainClaim(tx, tenantId, claimId));
  }
  const current = await readOwnDomainClaim(tx, tenantId, claimId);
  assertObservationBinds(current, dto.challenge_ref, observation, now);
  const owner = await tx.tenant_domain_claims.findFirst({
    where: {
      domain: current.domain,
      state: 'verified',
      id: { not: current.id },
    },
    select: { id: true },
  });
  if (owner) throw domainProofInvalid();
  const won = await casDomainClaim(tx, current, {
    state: 'verified',
    verified_at: now,
    proof_ref: observation.proof_ref,
  });
  if (!won) throw domainProofInvalid();
  await recordClaimTransition(tx, {
    tenantId,
    actorUserId,
    kind: 'domain',
    claimId,
    transition: 'verify',
    intentId: dto.intent_id,
    digest,
  });
  return projectDomainClaim(await readOwnDomainClaim(tx, tenantId, claimId));
}

/** The locked challenge swap of DomainClaimService.rotate. */
export async function rotateDomainClaimInTx(
  tx: Tx,
  tenantId: string,
  claimId: string,
  actorUserId: string,
  dto: TenancyLifecycleRotateDomainDto,
  digest: string,
  pre: { claim: DomainClaimRow },
  challenge: Challenge,
) {
  if (await readClaimReplay(tx, tenantId, dto.intent_id, digest)) {
    return projectDomainClaim(await readOwnDomainClaim(tx, tenantId, claimId));
  }
  const current = await readOwnDomainClaim(tx, tenantId, claimId);
  if (
    current.version !== pre.claim.version ||
    !(await casDomainClaim(tx, current, challengeData(challenge)))
  ) {
    throw domainProofInvalid();
  }
  await recordClaimTransition(tx, {
    tenantId,
    actorUserId,
    kind: 'domain',
    claimId,
    transition: 'rotate',
    intentId: dto.intent_id,
    digest,
  });
  return projectDomainClaim(await readOwnDomainClaim(tx, tenantId, claimId));
}

/** The locked removal of DomainClaimService.remove. */
export async function removeDomainClaimInTx(
  tx: Tx,
  tenantId: string,
  claimId: string,
  actorUserId: string,
  dto: TenancyLifecycleRemoveDomainDto,
  digest: string,
  now: Date,
) {
  const replay = await readClaimReplay(tx, tenantId, dto.intent_id, digest);
  const current = await readOwnDomainClaim(tx, tenantId, claimId);
  if (replay || current.state === 'removed')
    return { row: current, removed: false };
  if (
    !(await casDomainClaim(tx, current, {
      state: 'removed',
      removed_at: now,
      removal_reason: dto.reason,
    }))
  ) {
    return {
      row: await readOwnDomainClaim(tx, tenantId, claimId),
      removed: false,
    };
  }
  await recordClaimTransition(tx, {
    tenantId,
    actorUserId,
    kind: 'domain',
    claimId,
    transition: 'remove',
    intentId: dto.intent_id,
    digest,
  });
  return {
    row: await readOwnDomainClaim(tx, tenantId, claimId),
    removed: true,
  };
}
