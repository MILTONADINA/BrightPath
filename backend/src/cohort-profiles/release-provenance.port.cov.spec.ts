import { UnverifiedReleaseProvenance } from './release-provenance.port';

describe('UnverifiedReleaseProvenance', () => {
  it('answers not verified', async () => {
    await expect(new UnverifiedReleaseProvenance().verified()).resolves.toBe(
      false,
    );
  });
});
