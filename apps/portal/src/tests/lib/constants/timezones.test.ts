import { describe, it, expect } from 'vitest';
import { TIMEZONES } from '@/lib/constants/timezones';

describe('TIMEZONES', () => {
  it('is an array', () => {
    expect(Array.isArray(TIMEZONES)).toBe(true);
  });

  it('contains Africa/Nairobi (Kenya)', () => {
    const values = TIMEZONES.map((t) => t.value);
    expect(values).toContain('Africa/Nairobi');
  });

  it('contains Africa/Lagos (Nigeria)', () => {
    const values = TIMEZONES.map((t) => t.value);
    expect(values).toContain('Africa/Lagos');
  });

  it('contains Africa/Cairo (Egypt)', () => {
    const values = TIMEZONES.map((t) => t.value);
    expect(values).toContain('Africa/Cairo');
  });

  it('contains Africa/Johannesburg (South Africa)', () => {
    const values = TIMEZONES.map((t) => t.value);
    expect(values).toContain('Africa/Johannesburg');
  });

  it('contains Africa/Accra (Ghana)', () => {
    const values = TIMEZONES.map((t) => t.value);
    expect(values).toContain('Africa/Accra');
  });

  it('contains Africa/Dar_es_Salaam (Tanzania)', () => {
    const values = TIMEZONES.map((t) => t.value);
    expect(values).toContain('Africa/Dar_es_Salaam');
  });

  it('contains Africa/Kampala (Uganda)', () => {
    const values = TIMEZONES.map((t) => t.value);
    expect(values).toContain('Africa/Kampala');
  });

  it('contains Africa/Kigali (Rwanda)', () => {
    const values = TIMEZONES.map((t) => t.value);
    expect(values).toContain('Africa/Kigali');
  });

  it('contains Atlantic/Cape_Verde (Cape Verde)', () => {
    const values = TIMEZONES.map((t) => t.value);
    expect(values).toContain('Atlantic/Cape_Verde');
  });

  it('contains Indian/Antananarivo (Madagascar)', () => {
    const values = TIMEZONES.map((t) => t.value);
    expect(values).toContain('Indian/Antananarivo');
  });

  it('contains Indian/Mauritius (Mauritius)', () => {
    const values = TIMEZONES.map((t) => t.value);
    expect(values).toContain('Indian/Mauritius');
  });

  it('contains major world timezones: Europe/London, Europe/Paris', () => {
    const values = TIMEZONES.map((t) => t.value);
    expect(values).toContain('Europe/London');
    expect(values).toContain('Europe/Paris');
  });

  it('contains America/New_York and Asia/Dubai', () => {
    const values = TIMEZONES.map((t) => t.value);
    expect(values).toContain('America/New_York');
    expect(values).toContain('Asia/Dubai');
  });

  it('every entry has value and label', () => {
    expect(TIMEZONES.length).toBeGreaterThan(0);
    for (const tz of TIMEZONES) {
      expect(typeof tz.value).toBe('string');
      expect(typeof tz.label).toBe('string');
      expect(tz.value.length).toBeGreaterThan(0);
      expect(tz.label.length).toBeGreaterThan(0);
    }
  });

  it('all values are unique', () => {
    const values = TIMEZONES.map((t) => t.value);
    const unique = new Set(values);
    expect(unique.size).toBe(values.length);
  });

  it('African timezones start with Africa/', () => {
    const africanTzs = TIMEZONES.filter((t) => t.value.startsWith('Africa/'));
    expect(africanTzs.length).toBeGreaterThanOrEqual(50);
  });

  it('Africa/Nairobi label mentions Kenya', () => {
    const nairobi = TIMEZONES.find((t) => t.value === 'Africa/Nairobi');
    expect(nairobi?.label).toMatch(/kenya/i);
  });

  it('Africa/Nairobi label mentions EAT', () => {
    const nairobi = TIMEZONES.find((t) => t.value === 'Africa/Nairobi');
    expect(nairobi?.label).toContain('EAT');
  });
});
