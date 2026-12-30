import {
  UnconfiguredReferralAuthority,
  UnconfiguredReferralDispatch,
} from './clinical-referral.ports';

describe('unconfigured referral ports', () => {
  it('grants nobody issuing or recipient authority', async () => {
    const port = new UnconfiguredReferralAuthority();
    await expect(
      port.hasIssuingAuthority({
        tenantId: 't1',
        organizationId: 'org-1',
        actorId: 'u1',
      }),
    ).resolves.toBe(false);
    await expect(
      port.recipientHasAuthority({
        tenantId: 't1',
        organizationId: 'org-1',
        recipientRef: 'r1',
      }),
    ).resolves.toBe(false);
  });

  it('never sends when no adapter is configured', async () => {
    const port = new UnconfiguredReferralDispatch();
    expect(port.isConfigured()).toBe(false);
    await expect(
      port.send({
        referral_id: 'ref-1',
        learner_ref: 'l1',
        recipient_ref: 'r1',
        purpose_code: 'care',
        minimum_summary: 'note',
        version_no: 1,
      }),
    ).rejects.toThrow('referral dispatch adapter is not configured');
  });
});
