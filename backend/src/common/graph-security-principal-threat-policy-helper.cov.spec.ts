import { supportElevationValid } from './graph-security-principal-threat-policy-helper';

describe('support elevation window', () => {
  it('refuses an expiry that is not after the start', () => {
    const at = new Date('2026-01-01T00:00:00Z');
    expect(
      supportElevationValid(
        { operatorId: 'op-1', reason: 'drill', startedAt: at, expiresAt: at },
        new Date('2026-01-01T00:01:00Z'),
      ),
    ).toMatchObject({ valid: false, denial: 'SUPPORT_ELEVATION_EXPIRY_MISSING' });
  });
});
