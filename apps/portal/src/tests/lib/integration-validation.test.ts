/**
 * Tests for lib/integration-validation.ts
 *
 * Tests mpesaConfigSchema, smsConfigSchema, whatsappConfigSchema
 * and the exported TypeScript types (via zod inference).
 */

import { describe, it, expect } from 'vitest';
import {
  mpesaConfigSchema,
  smsConfigSchema,
  whatsappConfigSchema,
} from '@/lib/integration-validation';

// ─── Fixtures ───────────────────────────────────────────────────────────────

const validMpesa = {
  shortcode: '123456',
  consumer_key: 'a'.repeat(25),
  consumer_secret: 'b'.repeat(25),
  passkey: 'c'.repeat(15),
  is_sandbox: true,
};

const validSms = {
  username: 'brightpath',
  api_key: 'key123456789',
  sender_id: 'BPATH',
  is_sandbox: false,
};

const validWhatsApp = {
  phone_number_id: '1234567890',
  access_token: 'a'.repeat(60),
  is_sandbox: false,
};

describe('lib/integration-validation.ts', () => {
  // ===== mpesaConfigSchema =====
  describe('mpesaConfigSchema', () => {
    it('accepts a valid M-Pesa config', () => {
      const result = mpesaConfigSchema.safeParse(validMpesa);
      expect(result.success).toBe(true);
    });

    // shortcode
    it('rejects shortcode shorter than 6 characters', () => {
      const result = mpesaConfigSchema.safeParse({ ...validMpesa, shortcode: '12345' });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues.some(i => i.path.includes('shortcode'))).toBe(true);
      }
    });

    it('rejects shortcode longer than 20 characters', () => {
      const result = mpesaConfigSchema.safeParse({ ...validMpesa, shortcode: '1'.repeat(21) });
      expect(result.success).toBe(false);
    });

    it('rejects shortcode with non-numeric characters', () => {
      const result = mpesaConfigSchema.safeParse({ ...validMpesa, shortcode: 'ABC123' });
      expect(result.success).toBe(false);
    });

    it('accepts shortcode of exactly 6 digits', () => {
      const result = mpesaConfigSchema.safeParse({ ...validMpesa, shortcode: '123456' });
      expect(result.success).toBe(true);
    });

    // consumer_key
    it('rejects consumer_key shorter than 20 characters', () => {
      const result = mpesaConfigSchema.safeParse({ ...validMpesa, consumer_key: 'short' });
      expect(result.success).toBe(false);
    });

    it('rejects consumer_key longer than 100 characters', () => {
      const result = mpesaConfigSchema.safeParse({ ...validMpesa, consumer_key: 'a'.repeat(101) });
      expect(result.success).toBe(false);
    });

    it('accepts consumer_key of exactly 20 characters', () => {
      const result = mpesaConfigSchema.safeParse({ ...validMpesa, consumer_key: 'a'.repeat(20) });
      expect(result.success).toBe(true);
    });

    // consumer_secret
    it('rejects consumer_secret shorter than 20 characters', () => {
      const result = mpesaConfigSchema.safeParse({ ...validMpesa, consumer_secret: 'short_secret' });
      expect(result.success).toBe(false);
    });

    // passkey
    it('rejects passkey shorter than 10 characters', () => {
      const result = mpesaConfigSchema.safeParse({ ...validMpesa, passkey: 'short' });
      expect(result.success).toBe(false);
    });

    it('accepts passkey of exactly 10 characters', () => {
      const result = mpesaConfigSchema.safeParse({ ...validMpesa, passkey: 'p'.repeat(10) });
      expect(result.success).toBe(true);
    });

    // is_sandbox
    it('rejects non-boolean is_sandbox', () => {
      const result = mpesaConfigSchema.safeParse({ ...validMpesa, is_sandbox: 'true' });
      expect(result.success).toBe(false);
    });

    it('accepts is_sandbox=false', () => {
      const result = mpesaConfigSchema.safeParse({ ...validMpesa, is_sandbox: false });
      expect(result.success).toBe(true);
    });

    // missing required field
    it('rejects missing shortcode', () => {
      const { shortcode: _sc, ...rest } = validMpesa;
      const result = mpesaConfigSchema.safeParse(rest);
      expect(result.success).toBe(false);
    });
  });

  // ===== smsConfigSchema =====
  describe('smsConfigSchema', () => {
    it('accepts a valid SMS config', () => {
      const result = smsConfigSchema.safeParse(validSms);
      expect(result.success).toBe(true);
    });

    // username
    it('rejects username shorter than 3 characters', () => {
      const result = smsConfigSchema.safeParse({ ...validSms, username: 'ab' });
      expect(result.success).toBe(false);
    });

    it('rejects username longer than 50 characters', () => {
      const result = smsConfigSchema.safeParse({ ...validSms, username: 'u'.repeat(51) });
      expect(result.success).toBe(false);
    });

    it('accepts username of exactly 3 characters', () => {
      const result = smsConfigSchema.safeParse({ ...validSms, username: 'abc' });
      expect(result.success).toBe(true);
    });

    // api_key
    it('rejects api_key shorter than 10 characters', () => {
      const result = smsConfigSchema.safeParse({ ...validSms, api_key: 'shortkey' });
      expect(result.success).toBe(false);
    });

    it('accepts api_key of exactly 10 characters', () => {
      const result = smsConfigSchema.safeParse({ ...validSms, api_key: 'k'.repeat(10) });
      expect(result.success).toBe(true);
    });

    // sender_id
    it('rejects sender_id longer than 11 characters', () => {
      const result = smsConfigSchema.safeParse({ ...validSms, sender_id: 'TOOLONGNAME' + 'X' });
      expect(result.success).toBe(false);
    });

    it('rejects sender_id with lowercase letters', () => {
      const result = smsConfigSchema.safeParse({ ...validSms, sender_id: 'bpath' });
      expect(result.success).toBe(false);
    });

    it('rejects empty sender_id', () => {
      const result = smsConfigSchema.safeParse({ ...validSms, sender_id: '' });
      expect(result.success).toBe(false);
    });

    it('accepts sender_id with uppercase and numbers', () => {
      const result = smsConfigSchema.safeParse({ ...validSms, sender_id: 'SCHOOL123' });
      expect(result.success).toBe(true);
    });

    it('accepts sender_id of exactly 11 characters', () => {
      const result = smsConfigSchema.safeParse({ ...validSms, sender_id: 'ABCDE12345X' });
      expect(result.success).toBe(true);
    });

    it('rejects missing api_key', () => {
      const { api_key: _k, ...rest } = validSms;
      const result = smsConfigSchema.safeParse(rest);
      expect(result.success).toBe(false);
    });
  });

  // ===== whatsappConfigSchema =====
  describe('whatsappConfigSchema', () => {
    it('accepts a valid WhatsApp config', () => {
      const result = whatsappConfigSchema.safeParse(validWhatsApp);
      expect(result.success).toBe(true);
    });

    // phone_number_id
    it('rejects phone_number_id shorter than 10 characters', () => {
      const result = whatsappConfigSchema.safeParse({ ...validWhatsApp, phone_number_id: '12345' });
      expect(result.success).toBe(false);
    });

    it('rejects phone_number_id with non-numeric characters', () => {
      const result = whatsappConfigSchema.safeParse({ ...validWhatsApp, phone_number_id: 'ABCD123456' });
      expect(result.success).toBe(false);
    });

    it('accepts phone_number_id of exactly 10 digits', () => {
      const result = whatsappConfigSchema.safeParse({ ...validWhatsApp, phone_number_id: '1234567890' });
      expect(result.success).toBe(true);
    });

    // access_token
    it('rejects access_token shorter than 50 characters', () => {
      const result = whatsappConfigSchema.safeParse({ ...validWhatsApp, access_token: 'short' });
      expect(result.success).toBe(false);
    });

    it('accepts access_token of exactly 50 characters', () => {
      const result = whatsappConfigSchema.safeParse({ ...validWhatsApp, access_token: 't'.repeat(50) });
      expect(result.success).toBe(true);
    });

    it('rejects access_token longer than 500 characters', () => {
      const result = whatsappConfigSchema.safeParse({ ...validWhatsApp, access_token: 't'.repeat(501) });
      expect(result.success).toBe(false);
    });

    // optional fields
    it('accepts config without optional business_account_id', () => {
      const result = whatsappConfigSchema.safeParse(validWhatsApp);
      expect(result.success).toBe(true);
    });

    it('accepts config without optional webhook_verify_token', () => {
      const result = whatsappConfigSchema.safeParse(validWhatsApp);
      expect(result.success).toBe(true);
    });

    it('accepts business_account_id when provided', () => {
      const result = whatsappConfigSchema.safeParse({ ...validWhatsApp, business_account_id: '9876543210' });
      expect(result.success).toBe(true);
    });

    it('rejects business_account_id longer than 50 characters', () => {
      const result = whatsappConfigSchema.safeParse({ ...validWhatsApp, business_account_id: 'b'.repeat(51) });
      expect(result.success).toBe(false);
    });

    it('rejects missing access_token', () => {
      const { access_token: _at, ...rest } = validWhatsApp;
      const result = whatsappConfigSchema.safeParse(rest);
      expect(result.success).toBe(false);
    });

    it('rejects non-boolean is_sandbox', () => {
      const result = whatsappConfigSchema.safeParse({ ...validWhatsApp, is_sandbox: 1 });
      expect(result.success).toBe(false);
    });
  });

  // ===== Cross-schema =====
  describe('schema shape validation', () => {
    it('all three schemas export .safeParse', () => {
      expect(typeof mpesaConfigSchema.safeParse).toBe('function');
      expect(typeof smsConfigSchema.safeParse).toBe('function');
      expect(typeof whatsappConfigSchema.safeParse).toBe('function');
    });

    it('all three schemas export .parse', () => {
      expect(typeof mpesaConfigSchema.parse).toBe('function');
      expect(typeof smsConfigSchema.parse).toBe('function');
      expect(typeof whatsappConfigSchema.parse).toBe('function');
    });

    it('parsed MpesaConfig has correct shape', () => {
      const result = mpesaConfigSchema.parse(validMpesa);
      expect(result).toHaveProperty('shortcode');
      expect(result).toHaveProperty('consumer_key');
      expect(result).toHaveProperty('consumer_secret');
      expect(result).toHaveProperty('passkey');
      expect(result).toHaveProperty('is_sandbox');
    });

    it('parsed SmsConfig has correct shape', () => {
      const result = smsConfigSchema.parse(validSms);
      expect(result).toHaveProperty('username');
      expect(result).toHaveProperty('api_key');
      expect(result).toHaveProperty('sender_id');
      expect(result).toHaveProperty('is_sandbox');
    });

    it('parsed WhatsAppConfig has correct shape', () => {
      const result = whatsappConfigSchema.parse(validWhatsApp);
      expect(result).toHaveProperty('phone_number_id');
      expect(result).toHaveProperty('access_token');
      expect(result).toHaveProperty('is_sandbox');
    });
  });
});
