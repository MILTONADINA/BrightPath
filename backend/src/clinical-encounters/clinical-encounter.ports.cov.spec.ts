import {
  UnconfiguredClinicalAuthority,
  UnconfiguredClinicalConsent,
} from './clinical-encounter.ports';

describe('unconfigured clinical ports', () => {
  it('denies consent and authority', async () => {
    await expect(
      new UnconfiguredClinicalConsent().assentForCorrection(),
    ).resolves.toBe(false);
    await expect(
      new UnconfiguredClinicalAuthority().hasEncounterCorrectionAuthority(),
    ).resolves.toBe(false);
  });
});
