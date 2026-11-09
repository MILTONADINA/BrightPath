import { describe, it, expect } from 'vitest';
import { normalizeCountryPreset } from './normalize-country-preset';
import type { CountryPreset as CountryPresetWire } from '@/lib/api/settings';

const wire = (overrides: Partial<CountryPresetWire>): CountryPresetWire => ({
  id: 'c-ke',
  name: 'Kenya',
  currency: 'KES',
  ...overrides,
});

describe('normalizeCountryPreset', () => {
  it('upper-cases a plain ISO currency code and uses it as its own name', () => {
    const preset = normalizeCountryPreset(wire({ currency: ' kes ' }));
    expect(preset.currency).toEqual({ code: 'KES', symbol: '', name: 'KES' });
  });

  it('reads the legacy JSON currency object and keeps its symbol and name', () => {
    const preset = normalizeCountryPreset(
      wire({ currency: '{"code":"ugx","symbol":"USh","name":"Ugandan Shilling"}' }),
    );
    expect(preset.currency).toEqual({ code: 'UGX', symbol: 'USh', name: 'Ugandan Shilling' });
  });

  it('labels a preset with no name as an unknown country instead of an empty string', () => {
    const preset = normalizeCountryPreset(wire({ name: '' }));
    expect(preset.name).toBe('Unknown Country');
    expect(preset.education).toEqual({});
  });
});
