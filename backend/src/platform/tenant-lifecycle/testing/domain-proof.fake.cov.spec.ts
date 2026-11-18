import { FakeDomainProof } from './domain-proof.fake';

describe('fake domain proof clock', () => {
  it('stamps challenges with the default clock', async () => {
    const proof = new FakeDomainProof();
    const challenge = await proof.issueChallenge({
      tenantId: 't1',
      claimId: 'claim-abcd',
      domain: 'school.example.test',
    });
    expect(challenge.issued_at.toISOString()).toBe('2026-11-12T08:00:00.000Z');
    expect(challenge.challenge_ref).toContain('abcd');
  });
});
