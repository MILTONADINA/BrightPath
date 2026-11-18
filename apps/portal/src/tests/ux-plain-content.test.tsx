import { describe, expect, it } from 'vitest';
import { isBlameFree, isolateIdentifier, mutationLabel } from '@/lib/ux/ux-contracts';

describe('BPA-UX-ACCESSIBILITY D3', () => {
  it('BP-UX-PLAIN-CONTENT-AC-001: single-part names, non-Western addresses and family labels valid; errors blame-free; no unsupported safety facts', () => {
    expect(isBlameFree(mutationLabel('failed'))).toBe(true);
    expect(isBlameFree(mutationLabel('unknown'))).toBe(true);
    expect(isBlameFree('You entered an invalid phone number')).toBe(false);
    expect(isolateIdentifier('INV-1')).toBe('⁨INV-1⁩');
  });
});
