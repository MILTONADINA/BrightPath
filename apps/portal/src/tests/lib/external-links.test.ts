/**
 * Tests for lib/external-links.ts
 *
 * Tests EXTERNAL_LINKS constant and getExternalLink helper.
 * Pure utility module — no mocks required.
 */

import { describe, it, expect } from 'vitest';
import { EXTERNAL_LINKS, getExternalLink } from '@/lib/external-links';

describe('external-links', () => {
  // ========== EXTERNAL_LINKS constant ==========
  describe('EXTERNAL_LINKS', () => {
    it('exports safaricom developer URL', () => {
      expect(EXTERNAL_LINKS.safaricom.developer).toMatch(/^https?:\/\//);
    });

    it('exports africastalking dashboard URL', () => {
      expect(EXTERNAL_LINKS.africastalking.dashboard).toMatch(/^https?:\/\//);
    });

    it('exports whatsapp business URL', () => {
      expect(EXTERNAL_LINKS.whatsapp.business).toMatch(/^https?:\/\//);
    });

    it('exports sentry as a string URL', () => {
      expect(typeof EXTERNAL_LINKS.sentry).toBe('string');
      expect(EXTERNAL_LINKS.sentry).toContain('sentry.io');
    });

    it('exports support as mailto link', () => {
      expect(EXTERNAL_LINKS.support).toMatch(/^mailto:/);
    });

    it('exports feedback as mailto link', () => {
      expect(EXTERNAL_LINKS.feedback).toMatch(/^mailto:/);
    });
  });

  // ========== getExternalLink ==========
  describe('getExternalLink', () => {
    it('returns string directly for flat string categories', () => {
      const link = getExternalLink('sentry');
      expect(link).toBe(EXTERNAL_LINKS.sentry);
    });

    it('returns sub-key value for nested object categories', () => {
      const link = getExternalLink('safaricom', 'developer');
      expect(link).toBe(EXTERNAL_LINKS.safaricom.developer);
    });

    it('returns docs sub-key for africastalking', () => {
      const link = getExternalLink('africastalking', 'docs');
      expect(link).toBe(EXTERNAL_LINKS.africastalking.docs);
    });

    it('returns empty string for unknown sub-key on nested category', () => {
      const link = getExternalLink('safaricom', 'nonexistent' as never);
      expect(link).toBe('');
    });

    it('returns support mailto link', () => {
      const link = getExternalLink('support');
      expect(link).toBe(EXTERNAL_LINKS.support);
    });

    it('returns troubleshooting URL', () => {
      const link = getExternalLink('troubleshooting');
      expect(typeof link).toBe('string');
      expect(link.length).toBeGreaterThan(0);
    });

    it('returns whatsapp business URL with correct key', () => {
      const link = getExternalLink('whatsapp', 'business');
      expect(link).toContain('facebook.com');
    });

    it('returns logrocket URL', () => {
      const link = getExternalLink('logrocket');
      expect(link).toContain('logrocket');
    });
  });
});
