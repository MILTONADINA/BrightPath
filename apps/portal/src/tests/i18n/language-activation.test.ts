import { afterAll, describe, expect, it } from 'vitest';
import i18n, { activateLanguage } from '@/i18n/config';

describe('canonical language activation', () => {
  afterAll(async () => {
    await activateLanguage('en');
  });

  it.each([
    ['sw', 'Karibu BrightPath', 'ltr'],
    ['ar', 'مرحباً بك في BrightPath', 'rtl'],
  ])('loads %s resources before activation and updates direction', async (language, welcome, direction) => {
    await activateLanguage(language);

    expect(i18n.resolvedLanguage).toBe(language);
    expect(i18n.t('welcome', { ns: 'common' })).toBe(welcome);
    expect(document.documentElement.lang).toBe(language);
    expect(document.documentElement.dir).toBe(direction);
  });
});
