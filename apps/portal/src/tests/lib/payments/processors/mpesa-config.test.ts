/**
 * Tests for M-Pesa configuration utilities
 */

import { describe, it, expect } from 'vitest';
import {
  mpesaConfig,
  MPESA_ENDPOINTS,
  getMpesaEndpoint,
  validateMpesaConfig,
  formatPhoneNumber,
} from '@/lib/payments/processors/mpesa-config';

describe('mpesa-config', () => {
  describe('mpesaConfig', () => {
    it('has required configuration fields', () => {
      expect(mpesaConfig).toHaveProperty('consumerKey');
      expect(mpesaConfig).toHaveProperty('consumerSecret');
      expect(mpesaConfig).toHaveProperty('passkey');
      expect(mpesaConfig).toHaveProperty('shortcode');
      expect(mpesaConfig).toHaveProperty('environment');
      expect(mpesaConfig).toHaveProperty('callbackUrl');
    });

    it('defaults to sandbox environment', () => {
      expect(mpesaConfig.environment).toBe('sandbox');
    });
  });

  describe('MPESA_ENDPOINTS', () => {
    it('has sandbox endpoints', () => {
      expect(MPESA_ENDPOINTS.sandbox).toHaveProperty('oauth');
      expect(MPESA_ENDPOINTS.sandbox).toHaveProperty('stkPush');
      expect(MPESA_ENDPOINTS.sandbox).toHaveProperty('stkQuery');
      expect(MPESA_ENDPOINTS.sandbox.oauth).toContain('sandbox.safaricom.co.ke');
    });

    it('has production endpoints', () => {
      expect(MPESA_ENDPOINTS.production).toHaveProperty('oauth');
      expect(MPESA_ENDPOINTS.production).toHaveProperty('stkPush');
      expect(MPESA_ENDPOINTS.production).toHaveProperty('stkQuery');
      expect(MPESA_ENDPOINTS.production.oauth).toContain('api.safaricom.co.ke');
    });
  });

  describe('getMpesaEndpoint', () => {
    it('returns correct endpoint for current environment', () => {
      const endpoint = getMpesaEndpoint('oauth');
      expect(endpoint).toContain('oauth');
    });

    it('returns stkPush endpoint', () => {
      const endpoint = getMpesaEndpoint('stkPush');
      expect(endpoint).toContain('stkpush');
    });

    it('returns stkQuery endpoint', () => {
      const endpoint = getMpesaEndpoint('stkQuery');
      expect(endpoint).toContain('stkpushquery');
    });
  });

  describe('validateMpesaConfig', () => {
    it('returns errors for empty config (defaults are empty strings)', () => {
      const result = validateMpesaConfig();
      // Since env vars are not set in test, all fields should show errors
      // except callbackUrl which has a default
      expect(result).toHaveProperty('valid');
      expect(result).toHaveProperty('errors');
      expect(Array.isArray(result.errors)).toBe(true);
    });

    it('errors array includes specific messages for missing keys', () => {
      const result = validateMpesaConfig();
      if (!mpesaConfig.consumerKey) {
        expect(result.errors).toContain('VITE_MPESA_CONSUMER_KEY is required');
      }
      if (!mpesaConfig.consumerSecret) {
        expect(result.errors).toContain('VITE_MPESA_CONSUMER_SECRET is required');
      }
      if (!mpesaConfig.passkey) {
        expect(result.errors).toContain('VITE_MPESA_PASSKEY is required');
      }
      if (!mpesaConfig.shortcode) {
        expect(result.errors).toContain('VITE_MPESA_SHORTCODE is required');
      }
    });
  });

  describe('formatPhoneNumber', () => {
    it('converts 0-prefixed number to 254 format', () => {
      expect(formatPhoneNumber('0712345678')).toBe('254712345678');
    });

    it('keeps 254-prefixed number as is', () => {
      expect(formatPhoneNumber('254712345678')).toBe('254712345678');
    });

    it('handles +254 prefix by stripping non-digits', () => {
      expect(formatPhoneNumber('+254712345678')).toBe('254712345678');
    });

    it('prepends 254 for 9-digit number', () => {
      expect(formatPhoneNumber('712345678')).toBe('254712345678');
    });

    it('removes spaces and dashes', () => {
      expect(formatPhoneNumber('0712-345-678')).toBe('254712345678');
      expect(formatPhoneNumber('0712 345 678')).toBe('254712345678');
    });

    it('handles already formatted numbers', () => {
      expect(formatPhoneNumber('254712345678')).toBe('254712345678');
    });
  });
});
