import { describe, expect, it } from 'vitest';
import { WHATSAPP_CAPABILITY } from './communication-channel-capabilities';

describe('WHATSAPP_CAPABILITY', () => {
  it('is unavailable with a human-readable reason until a backend provider route exists', () => {
    expect(WHATSAPP_CAPABILITY.available).toBe(false);
    expect(WHATSAPP_CAPABILITY.reason).toMatch(/unavailable/i);
    expect(WHATSAPP_CAPABILITY.reason.length).toBeGreaterThan(0);
  });
});
