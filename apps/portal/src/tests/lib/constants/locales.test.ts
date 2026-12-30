import { describe, it, expect } from 'vitest';
import { LOCALES } from '@/lib/constants/locales';

describe('LOCALES', () => {
  it('is an array', () => {
    expect(Array.isArray(LOCALES)).toBe(true);
  });

  it('has 8 locales', () => {
    expect(LOCALES.length).toBe(8);
  });

  it('contains en-US (English US)', () => {
    const values = LOCALES.map((l) => l.value);
    expect(values).toContain('en-US');
  });

  it('contains en-GB (English UK)', () => {
    const values = LOCALES.map((l) => l.value);
    expect(values).toContain('en-GB');
  });

  it('contains en-KE (English Kenya)', () => {
    const values = LOCALES.map((l) => l.value);
    expect(values).toContain('en-KE');
  });

  it('contains sw-KE (Swahili)', () => {
    const values = LOCALES.map((l) => l.value);
    expect(values).toContain('sw-KE');
  });

  it('contains fr-FR (French)', () => {
    const values = LOCALES.map((l) => l.value);
    expect(values).toContain('fr-FR');
  });

  it('contains es-ES (Spanish)', () => {
    const values = LOCALES.map((l) => l.value);
    expect(values).toContain('es-ES');
  });

  it('contains pt-PT (Portuguese)', () => {
    const values = LOCALES.map((l) => l.value);
    expect(values).toContain('pt-PT');
  });

  it('contains ar-SA (Arabic)', () => {
    const values = LOCALES.map((l) => l.value);
    expect(values).toContain('ar-SA');
  });

  it('every entry has value and label', () => {
    expect(LOCALES.length).toBeGreaterThan(0);
    for (const locale of LOCALES) {
      expect(typeof locale.value).toBe('string');
      expect(typeof locale.label).toBe('string');
      expect(locale.value.length).toBeGreaterThan(0);
      expect(locale.label.length).toBeGreaterThan(0);
    }
  });

  it('all values are unique', () => {
    const values = LOCALES.map((l) => l.value);
    const unique = new Set(values);
    expect(unique.size).toBe(values.length);
  });

  it('all values follow BCP-47 format (xx-XX)', () => {
    const bcp47Pattern = /^[a-z]{2,3}-[A-Z]{2}$/;
    expect(LOCALES.length).toBeGreaterThan(0);
    for (const locale of LOCALES) {
      expect(locale.value).toMatch(bcp47Pattern);
    }
  });

  it('sw-KE label mentions East Africa', () => {
    const swahili = LOCALES.find((l) => l.value === 'sw-KE');
    expect(swahili?.label).toMatch(/east africa/i);
  });
});
