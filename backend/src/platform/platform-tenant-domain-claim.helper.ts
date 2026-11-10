import { randomBytes } from 'crypto';
import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';

/**
 * feature-36 FR-021 (BP-TENANT-DOMAIN-VERIFY-001). A custom-domain claim is
 * bound only by the exact provider challenge: a DNS TXT record at
 * `_brightpath-challenge.<domain>` whose value names this claim and this claim's
 * token. A claim that expired, belongs to another tenant, was already bound or
 * removed, or whose record cannot be read is refused. Binding grants no tenant,
 * session or school authority.
 */

/** Reads TXT values for a name. Production uses DNS; tests inject a fake. */
export interface DomainProofReader {
  resolveTxt(name: string): Promise<string[]>;
}

const DOMAIN_CHALLENGE_LABEL = '_brightpath-challenge';
const DOMAIN_CLAIM_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const DOMAIN_PATTERN =
  /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export interface DomainClaimView {
  id: string;
  domain: string;
  state: string;
  expiresAt: Date;
  /** Present only while the claim is pending; the exact value the DNS record must carry. */
  challengeRecordName: string | null;
  challengeValue: string | null;
  replayed: boolean;
}

function challengeRecordName(domain: string): string {
  return `${DOMAIN_CHALLENGE_LABEL}.${domain}`;
}

function expectedChallengeValue(claimId: string, token: string): string {
  return `brightpath-domain-verify=${claimId}.${token}`;
}

function invalid(): DomainException {
  return new DomainException(
    ErrorCode.DOMAIN_CLAIM_INVALID,
    'The domain must be a lowercase fully qualified domain name.',
  );
}

function conflict(): DomainException {
  return new DomainException(
    ErrorCode.DOMAIN_CLAIM_CONFLICT,
    'This domain cannot be claimed.',
  );
}

function stateConflict(): DomainException {
  return new DomainException(
    ErrorCode.DOMAIN_CLAIM_STATE_CONFLICT,
    'The domain claim is not in a state that allows this change.',
  );
}

function proofInvalid(): DomainException {
  return new DomainException(
    ErrorCode.DOMAIN_PROOF_INVALID,
    'The domain ownership proof is missing, stale or does not match this claim.',
  );
}

type ClaimRow = {
  id: string;
  tenant_id: string;
  domain: string;
  state: string;
  challenge_token: string;
  expires_at: Date;
  intent_id: string;
  bound_at: Date | null;
};

function viewOf(row: ClaimRow, replayed: boolean): DomainClaimView {
  const pending = row.state === 'PENDING';
  return {
    id: row.id,
    domain: row.domain,
    state: row.state,
    expiresAt: row.expires_at,
    challengeRecordName: pending ? challengeRecordName(row.domain) : null,
    challengeValue: pending
      ? expectedChallengeValue(row.id, row.challenge_token)
      : null,
    replayed,
  };
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: unknown }).code === 'P2002'
  );
}

/**
 * The claim store, satisfied by PrismaService or an interactive transaction
 * client, so a claim can commit in the same transaction as its tenant.
 */
export type DomainClaimStore = Pick<PrismaService, 'tenant_domain_claims'>;

/** Issue a pending claim. A replayed intent returns the stored claim. */
export async function issueDomainClaim(
  prisma: DomainClaimStore,
  input: {
    tenantId: string;
    domain: string;
    intentId: string;
    actorId: string | null;
    now: Date;
    token?: string;
  },
): Promise<DomainClaimView> {
  if (!DOMAIN_PATTERN.test(input.domain)) throw invalid();
  const replay = await prisma.tenant_domain_claims.findFirst({
    where: { tenant_id: input.tenantId, intent_id: input.intentId },
  });
  if (replay) {
    if (replay.domain !== input.domain) {
      throw new DomainException(
        ErrorCode.DOMAIN_CLAIM_CONFLICT,
        'This request id was already used for a different domain claim.',
      );
    }
    return viewOf(replay, true);
  }
  const bound = await prisma.tenant_domain_claims.findFirst({
    where: { domain: input.domain, state: 'BOUND' },
    select: { id: true },
  });
  if (bound) throw conflict();

  try {
    const created = await prisma.tenant_domain_claims.create({
      data: {
        tenant_id: input.tenantId,
        domain: input.domain,
        state: 'PENDING',
        challenge_token: input.token ?? randomBytes(24).toString('hex'),
        expires_at: new Date(input.now.getTime() + DOMAIN_CLAIM_TTL_MS),
        intent_id: input.intentId,
        actor_id: input.actorId,
      },
    });
    return viewOf(created, false);
  } catch (err) {
    if (isUniqueViolation(err)) throw conflict();
    throw err;
  }
}

/**
 * Bind a pending claim on the exact provider challenge. Returns null when the
 * claim is not in this tenant (404). A lookup failure fails closed.
 */
export async function verifyDomainClaim(
  prisma: PrismaService,
  proof: DomainProofReader,
  input: { tenantId: string; claimId: string; now: Date },
): Promise<DomainClaimView | null> {
  const claim = await prisma.tenant_domain_claims.findFirst({
    where: { id: input.claimId, tenant_id: input.tenantId },
  });
  if (!claim) return null;
  if (claim.state === 'BOUND') return viewOf(claim, true);
  if (claim.state !== 'PENDING') throw stateConflict();
  if (claim.expires_at.getTime() <= input.now.getTime()) throw proofInvalid();

  const observed = await proof
    .resolveTxt(challengeRecordName(claim.domain))
    .catch(() => [] as string[]);
  const expected = expectedChallengeValue(claim.id, claim.challenge_token);
  const matched = observed.some((value) => value.trim() === expected);
  if (!matched) throw proofInvalid();

  try {
    const moved = await prisma.tenant_domain_claims.updateMany({
      where: { id: claim.id, tenant_id: input.tenantId, state: 'PENDING' },
      data: { state: 'BOUND', bound_at: input.now },
    });
    if (moved.count !== 1) throw stateConflict();
  } catch (err) {
    if (isUniqueViolation(err)) throw conflict();
    throw err;
  }
  return viewOf({ ...claim, state: 'BOUND', bound_at: input.now }, false);
}

/** Remove a bound claim (auditable transition; the row is kept). */
export async function removeDomainClaim(
  prisma: PrismaService,
  input: { tenantId: string; claimId: string; now: Date },
): Promise<DomainClaimView | null> {
  const claim = await prisma.tenant_domain_claims.findFirst({
    where: { id: input.claimId, tenant_id: input.tenantId },
  });
  if (!claim) return null;
  if (claim.state === 'REMOVED') return viewOf(claim, true);
  if (claim.state !== 'BOUND') throw stateConflict();
  const moved = await prisma.tenant_domain_claims.updateMany({
    where: { id: claim.id, tenant_id: input.tenantId, state: 'BOUND' },
    data: { state: 'REMOVED', removed_at: input.now },
  });
  if (moved.count !== 1) throw stateConflict();
  return viewOf({ ...claim, state: 'REMOVED' }, false);
}
