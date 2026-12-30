import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { cohortShapeWorld } from './cohort-profiles-shape.spec-helper';
import { ProfileClaimsController } from './profile-claims.controller';
import { ProfileClaimsService } from './profile-claims.service';

/** INV-CONTRACT-023: the claims check publishes what `checkClaims` returns on success. */
describe('INV-CONTRACT-023 profile claims check response matches its published DTO', () => {
  it('check: every named claim evidenced', async () => {
    const { raw, prisma } = cohortShapeWorld();
    raw.profile_cells.findFirst.mockResolvedValue({ profile_version: 1 });
    raw.profile_cells.findMany.mockResolvedValue([
      {
        dimension: 'country',
        subject: 'KE',
        label: 'Kenya',
        status: 'EVIDENCED',
        evidence_ref: 'ev-ke',
      },
    ]);
    const body = await new ProfileClaimsService(prisma as never).checkClaims(
      'actor-1',
      {
        profile_key: 'first-school',
        blocks: [{ surface: 'marketing', text: 'Available in Kenya.' }],
      } as never,
    );
    expect(body).toEqual({ checked_blocks: 1, unsupported: [] });
    expect(
      routeResponseMismatches(ProfileClaimsController, 'check', body),
    ).toEqual([]);
  });
});
