import { describe, expect, it } from 'vitest';
import { formatPersonName } from './person-name';

describe('BPA-UX-PLAIN-CONTENT-AC-001 (FR-016): names with no surname display cleanly', () => {
  it('joins first and last name when both are present', () => {
    expect(formatPersonName('Amina', 'Bello')).toBe('Amina Bello');
  });

  it('shows a single-part name without "null" or a trailing space', () => {
    expect(formatPersonName('Madonna', null)).toBe('Madonna');
    expect(formatPersonName('Madonna', undefined)).toBe('Madonna');
    expect(formatPersonName('Madonna', '   ')).toBe('Madonna');
  });

  it('returns an empty string when there is no name at all', () => {
    expect(formatPersonName(null, null)).toBe('');
  });
});
