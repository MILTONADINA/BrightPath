/**
 * Configurable domain-proof provider for behaviour specs. Each issued challenge
 * is recorded with its subject; `observe` answers what the provider's record
 * binds, and a test can override the next observation to model stale,
 * replayed or swapped proofs.
 */
import type {
  DomainChallenge,
  DomainClaimSubject,
  DomainProofObservation,
  DomainProofPort,
} from '../domain-proof.port';

export const CHALLENGE_TTL_MS = 60 * 60 * 1000;

export class FakeDomainProof implements DomainProofPort {
  configured = true;
  clock: () => Date = () => new Date('2026-11-12T08:00:00Z');
  issued: Array<DomainClaimSubject & DomainChallenge> = [];
  withdrawn: string[] = [];
  nextObservation: Partial<DomainProofObservation> | null = null;
  private counter = 0;

  isConfigured(): boolean {
    return this.configured;
  }

  issueChallenge(subject: DomainClaimSubject): Promise<DomainChallenge> {
    this.counter += 1;
    const issuedAt = this.clock();
    const challenge = {
      challenge_ref: `challenge-${this.counter}-${subject.claimId.slice(-4)}`,
      issued_at: issuedAt,
      expires_at: new Date(issuedAt.getTime() + CHALLENGE_TTL_MS),
    };
    this.issued.push({ ...subject, ...challenge });
    return Promise.resolve(challenge);
  }

  observe(
    subject: DomainClaimSubject & { challengeRef: string },
  ): Promise<DomainProofObservation> {
    const record = this.issued.find(
      (c) => c.challenge_ref === subject.challengeRef,
    );
    const base: DomainProofObservation = {
      status: record ? 'proven' : 'absent',
      challenge_ref: subject.challengeRef,
      // INV-TENANCY-012: the bound identity of a missing record is reported
      // as absent (the provider's unknown binding), never coerced to ''.
      bound_tenant_id: record?.tenantId ?? 'UNBOUND',
      bound_claim_id: record?.claimId ?? 'UNBOUND',
      proof_ref: `proof-${subject.challengeRef}`,
      observed_at: this.clock(),
    };
    const override = this.nextObservation;
    this.nextObservation = null;
    return Promise.resolve({ ...base, ...(override ?? {}) });
  }

  withdraw(
    subject: DomainClaimSubject & { challengeRef: string | null },
  ): Promise<void> {
    this.withdrawn.push(subject.claimId);

    return Promise.resolve();
  }
}
