import { ErrorCode } from '../common/errors/error-codes';
import { findUnsupportedClaims } from './profile-claims.helper';
import { ProfileClaimsService } from './profile-claims.service';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

/** Feature 08 FR-007 (INV-TRUTH-028, LB-08-PUBLIC-TEXT). */
describe('feature 08 public claims proof', () => {
  const cells = [
    {
      dimension: 'country',
      subject: 'KE',
      label: 'Kenya',
      status: 'EVIDENCED',
      evidence_ref: 'ev',
    },
    {
      dimension: 'country',
      subject: 'GH',
      label: 'Ghana',
      status: 'PLANNED',
      evidence_ref: null,
    },
    {
      dimension: 'provider',
      subject: 'mpesa',
      label: 'M-Pesa',
      status: 'UNAVAILABLE',
      evidence_ref: null,
    },
  ];

  it('INV-TRUTH-028 FR-007: marketing, pricing, terms and in-product text naming a country or provider without an evidenced cell is flagged per block', () => {
    const out = findUnsupportedClaims(
      ['Kenya schools welcome', 'Pay with M-Pesa in Ghana', 'Uganda soon'],
      cells,
    );
    expect(out).toEqual([
      {
        block_index: 1,
        term: 'M-Pesa',
        dimension: 'provider',
        subject: 'mpesa',
      },
      { block_index: 1, term: 'Ghana', dimension: 'country', subject: 'GH' },
      { block_index: 2, term: 'Uganda', dimension: 'country', subject: 'UG' },
    ]);
  });

  it('INV-TRUTH-028 FR-007: an unsupported claim blocks release with 422 and an audit fact that never carries the public text, while supported text passes', async () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.profile_cells.findFirst.mockResolvedValue({ profile_version: 1 });
    prisma.profile_cells.findMany.mockResolvedValue(cells);
    const service = new ProfileClaimsService(prisma as never);
    await expect(
      service.checkClaims('actor', {
        profile_key: 'p1',
        blocks: [
          { surface: 'pricing', text: 'Kenya plan' },
          { surface: 'marketing', text: 'Now in Ghana' },
        ],
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PROFILE_CLAIM_UNSUPPORTED });
    const audit = prisma.control_plane_audit_facts.create;
    expect(audit).toHaveBeenCalledTimes(1);
    expect(audit.mock.calls[0][0].data).toMatchObject({
      action: 'profile.claims.check_failed',
      outcome_code: ErrorCode.PROFILE_CLAIM_UNSUPPORTED,
      actor_id: 'actor',
    });
    expect(JSON.stringify(audit.mock.calls)).not.toContain('Now in Ghana');
    await expect(
      service.checkClaims('actor', {
        profile_key: 'p1',
        blocks: [{ surface: 'terms', text: 'Kenya plan' }],
      }),
    ).resolves.toEqual({ checked_blocks: 1, unsupported: [] });
    expect(audit).toHaveBeenCalledTimes(1);
  });
});
