import { ErrorCode } from '../common/errors/error-codes';
import { findUnsupportedClaims } from './profile-claims.helper';
import { ProfileClaimsService } from './profile-claims.service';
import { cohortProfilesPrismaDouble } from './testing/cohort-profiles-prisma.fixture';

/** Feature 08 FR-007 (INV-TRUTH-028, LB-08-PUBLIC-TEXT): unsupported public claims block. */
describe('FR-007 public claims check', () => {
  const evidenced = [
    {
      dimension: 'country',
      subject: 'KE',
      label: 'Kenya',
      status: 'EVIDENCED',
      evidence_ref: 'ev',
    },
    {
      dimension: 'provider',
      subject: 'mpesa',
      label: 'M-Pesa',
      status: 'UNAVAILABLE',
      evidence_ref: null,
    },
  ];

  it('flags a country claim with no evidenced cell and passes an evidenced one', () => {
    expect(
      findUnsupportedClaims(['Now serving schools in Kenya.'], evidenced),
    ).toEqual([]);
    expect(
      findUnsupportedClaims(['Available in Kenya and Ghana'], evidenced),
    ).toEqual([
      { block_index: 0, term: 'Ghana', dimension: 'country', subject: 'GH' },
    ]);
  });

  it('matches whole names, longest first, and recognises aliases', () => {
    const out = findUnsupportedClaims(
      ['Equatorial Guinea', 'Nigeria', 'Ivory Coast', 'South Sudan'],
      evidenced,
    );
    expect(out.map((u) => u.subject)).toEqual(['GQ', 'NG', 'CI', 'SS']);
  });

  it('flags an unavailable provider named by the profile', () => {
    expect(findUnsupportedClaims(['Pay fees with M-Pesa'], evidenced)).toEqual([
      {
        block_index: 0,
        term: 'M-Pesa',
        dimension: 'provider',
        subject: 'mpesa',
      },
    ]);
  });

  it('answers 422 PROFILE.CLAIM.UNSUPPORTED and audits the failure without the text', async () => {
    const prisma = cohortProfilesPrismaDouble();
    prisma.profile_cells.findFirst.mockResolvedValue({ profile_version: 1 });
    prisma.profile_cells.findMany.mockResolvedValue(evidenced);
    const service = new ProfileClaimsService(prisma as never);
    await expect(
      service.checkClaims('actor', {
        profile_key: 'p1',
        blocks: [
          {
            surface: 'marketing',
            text: 'Serving all of Africa: Kenya, Uganda',
          },
        ],
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PROFILE_CLAIM_UNSUPPORTED });
    const audit = prisma.control_plane_audit_facts.create.mock.calls[0][0];
    expect(JSON.stringify(audit)).not.toContain('Uganda');
    await expect(
      service.checkClaims('actor', {
        profile_key: 'p1',
        blocks: [{ surface: 'pricing', text: 'Kenya' }],
      }),
    ).resolves.toEqual({ checked_blocks: 1, unsupported: [] });
  });

  it('treats a profile with no cells as supporting no claim', async () => {
    const prisma = cohortProfilesPrismaDouble();
    await expect(
      new ProfileClaimsService(prisma as never).checkClaims('a', {
        profile_key: 'none',
        blocks: [{ surface: 'terms', text: 'Kenya' }],
      }),
    ).rejects.toMatchObject({ code: ErrorCode.PROFILE_CLAIM_UNSUPPORTED });
  });
});
