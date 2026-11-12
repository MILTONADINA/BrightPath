import { afterAll, describe, expect, it } from 'vitest';
import i18n, { activateLanguage } from '@/i18n/config';

// FR-013: FIRST_SCHOOL_PORTAL_V1 admits only the source locale until a reviewed
// translation receipt exists. A bundled pack is not an activation claim.
describe('canonical language activation', () => {
  afterAll(async () => {
    await activateLanguage('en');
  });

  it.each(['sw', 'ar'])('refuses unreviewed %s and falls back to English (ltr)', async (language) => {
    const decision = await activateLanguage(language);

    expect(decision.admitted).toBe(false);
    expect(i18n.resolvedLanguage).toBe('en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
  });
});
