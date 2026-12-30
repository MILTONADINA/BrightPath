import { Injectable } from '@nestjs/common';

/**
 * Provider adapter for custom-domain ownership challenges (feature 36 FR-021,
 * BP-TENANT-DOMAIN-VERIFY-001). O-36-3: no tenant-chosen custom domains in
 * release 1, so the bound default is unconfigured and every claim operation
 * that needs a provider challenge refuses before any effect.
 *
 * Adapter contract (for a future approved provider):
 * - The challenge is issued and observed by the provider; BrightPath never
 *   accepts a client-supplied DNS answer or token as proof.
 * - Any HTTP or DNS-over-HTTPS fetch MUST go through
 *   `assertSafeFetchUrl` (backend/src/common/ssrf-guard.ts); a tenant-chosen
 *   host is never fetched directly.
 * - `observe` reports what the provider's record binds (tenant, claim and
 *   challenge) and a provider-unique `proof_ref`; the service, not the
 *   adapter, decides whether that binds the domain.
 * - Platform-owned hosts (LB-29 app.<domain>, mail.<domain>) are refused.
 */
export const TENANT_DOMAIN_PROOF = Symbol('TENANT_DOMAIN_PROOF');

export interface DomainChallenge {
  challenge_ref: string;
  issued_at: Date;
  expires_at: Date;
}

export interface DomainProofObservation {
  status: 'proven' | 'absent' | 'indeterminate';
  /** Challenge the provider actually observed (must equal the outstanding one). */
  challenge_ref: string;
  /** Tenant and claim the provider's challenge record is bound to. */
  bound_tenant_id: string;
  bound_claim_id: string;
  /** Provider-unique observation id; consumed once (replay is refused). */
  proof_ref: string;
  observed_at: Date;
}

export interface DomainClaimSubject {
  tenantId: string;
  claimId: string;
  domain: string;
}

export interface DomainProofPort {
  isConfigured(): boolean;
  issueChallenge(subject: DomainClaimSubject): Promise<DomainChallenge>;
  observe(
    subject: DomainClaimSubject & { challengeRef: string },
  ): Promise<DomainProofObservation>;
  /** Best-effort withdrawal of the provider challenge after removal. */
  withdraw(
    subject: DomainClaimSubject & { challengeRef: string | null },
  ): Promise<void>;
}

@Injectable()
export class UnconfiguredDomainProof implements DomainProofPort {
  isConfigured(): boolean {
    return false;
  }

  issueChallenge(): Promise<DomainChallenge> {
    return Promise.reject(new Error('No domain-proof provider is configured'));
  }

  observe(): Promise<DomainProofObservation> {
    return Promise.reject(new Error('No domain-proof provider is configured'));
  }

  withdraw(): Promise<void> {
    return Promise.resolve();
  }
}
