import { describe, expect, it } from 'vitest';
import { formatPersonName } from '@/lib/person-name';

// Covers only the single-part-name facet of BP-UX-PLAIN-CONTENT-AC-001. The
// non-Western address, family label, blame-free error and emergency-text
// facets are not implemented and are not claimed by this file.
describe('BPA-UX-ACCESSIBILITY D3 BP-UX-PLAIN-CONTENT-AC-001: single-part names, non-Western addresses and family labels valid; errors blame-free; no unsupported safety facts', () => {
  it('single-part names are valid and display without a surname placeholder', () => {
    expect(formatPersonName('Madonna', null)).toBe('Madonna');
    expect(formatPersonName('Madonna', '')).toBe('Madonna');
    expect(formatPersonName('Madonna', '  ')).toBe('Madonna');
    expect(formatPersonName('Madonna', null)).not.toContain('null');
  });
});
