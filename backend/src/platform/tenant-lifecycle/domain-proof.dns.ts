import { randomBytes, createHash } from 'node:crypto';
import { Resolver } from 'node:dns/promises';
import { isIP } from 'node:net';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type {
  DomainChallenge,
  DomainClaimSubject,
  DomainProofObservation,
  DomainProofPort,
} from './domain-proof.port';

/** PROVISIONAL (feature 36 FR-021a): the TXT record is this label plus the domain. */
export const DNS_PROOF_LABEL = '_brightpath-verify';
const TIMEOUT_MS = 5000;
const TRIES = 2;
/** PROVISIONAL: how long one token may be used. */
const TOKEN_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

const NOT_PUBLIC = new Set(
  'arpa corp example home internal intranet invalid lan local localdomain localhost onion private test'.split(
    ' ',
  ),
);
const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/;

export function isPublicHostName(domain: string): boolean {
  const labels = domain.split('.');
  const last = labels[labels.length - 1];
  return (
    isIP(domain) === 0 &&
    domain.length <= 253 &&
    labels.length > 1 &&
    labels.every((label) => LABEL.test(label)) &&
    !/^\d+$/.test(last) &&
    !NOT_PUBLIC.has(last)
  );
}

export type TxtResolver = Pick<Resolver, 'resolveTxt'>;

const refused = (message: string) =>
  new DomainException(ErrorCode.DOMAIN_PROOF_INVALID, message);

/** A verify refusal: raised before any write, so the request key is released. */
const unverified = (message: string) =>
  Object.assign(refused(message), { provenNoEffect: true as const });

function assertPublic(domain: string, refuse = refused): void {
  if (!isPublicHostName(domain))
    throw refuse('Only a public domain name can be verified');
}

/**
 * Ownership proof by a DNS TXT lookup with node's resolver. It reads DNS only:
 * no request is ever sent to the domain, and a proof routes no traffic.
 */
export class DnsTxtDomainProof implements DomainProofPort {
  constructor(
    private readonly resolver: () => TxtResolver = () =>
      new Resolver({ timeout: TIMEOUT_MS, tries: TRIES }),
  ) {}

  isConfigured(): boolean {
    return true;
  }

  async issueChallenge(subject: DomainClaimSubject): Promise<DomainChallenge> {
    await Promise.resolve(); // a refusal below is a rejection, as the port says
    assertPublic(subject.domain);
    const issuedAt = new Date();
    return {
      challenge_ref: `bp-verify-${randomBytes(24).toString('hex')}`,
      issued_at: issuedAt,
      expires_at: new Date(issuedAt.getTime() + TOKEN_LIFETIME_MS),
    };
  }

  async observe(
    subject: DomainClaimSubject & { challengeRef: string },
  ): Promise<DomainProofObservation> {
    assertPublic(subject.domain, unverified);
    const name = `${DNS_PROOF_LABEL}.${subject.domain}`;
    const values = await this.lookup(name);
    if (values.length === 0)
      throw unverified(`The record ${name} was not found`);
    if (values.some((value) => value !== subject.challengeRef))
      throw unverified(
        `The record ${name} must hold only the current value shown on this page`,
      );
    return {
      status: 'proven',
      challenge_ref: subject.challengeRef,
      bound_tenant_id: subject.tenantId,
      bound_claim_id: subject.claimId,
      proof_ref: createHash('sha256')
        .update(`${subject.claimId}\n${subject.challengeRef}`)
        .digest('hex'),
      observed_at: new Date(),
    };
  }

  withdraw(): Promise<void> {
    return Promise.resolve();
  }

  private async lookup(name: string): Promise<string[]> {
    try {
      const records = await this.resolver().resolveTxt(name);
      return records.map((chunks) => chunks.join(''));
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'ENOTFOUND' || code === 'ENODATA') return [];
      throw unverified(
        'The DNS server did not answer, so the domain is not verified',
      );
    }
  }
}
