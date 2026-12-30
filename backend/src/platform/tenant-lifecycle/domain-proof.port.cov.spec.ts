import { UnconfiguredDomainProof } from './domain-proof.port';

describe('UnconfiguredDomainProof', () => {
  const proof = new UnconfiguredDomainProof();
  const subject = {
    tenantId: 'tenant-1',
    claimId: 'claim-1',
    domain: 'school.example.test',
  };

  it('refuses issue and observe and resolves withdraw', async () => {
    expect(proof.isConfigured()).toBe(false);
    await expect(proof.issueChallenge(subject)).rejects.toThrow(
      'No domain-proof provider is configured',
    );
    await expect(
      proof.observe({ ...subject, challengeRef: 'ch-1' }),
    ).rejects.toThrow('No domain-proof provider is configured');
    await expect(
      proof.withdraw({ ...subject, challengeRef: null }),
    ).resolves.toBeUndefined();
  });
});
