import { describe, it, expect } from 'vitest';
import { z } from 'zod';

describe('Validation Schemas', () => {
  describe('Email Validation', () => {
    const emailSchema = z.string().email();

    it('should validate correct emails', () => {
      expect(() => emailSchema.parse('test@example.com')).not.toThrow();
      expect(() => emailSchema.parse('user.name@domain.co.uk')).not.toThrow();
      expect(() => emailSchema.parse('test+tag@example.com')).not.toThrow();
    });

    it('should reject invalid emails', () => {
      expect(() => emailSchema.parse('invalid')).toThrow();
      expect(() => emailSchema.parse('missing@domain')).toThrow();
      expect(() => emailSchema.parse('@nodomain.com')).toThrow();
    });
  });

  describe('Phone Validation', () => {
    // E.164 format: optional +, first digit 1-9, then 2-14 more digits (min 3 digits total)
    const phoneSchema = z.string().regex(/^\+?[1-9]\d{2,14}$/);

    it('should validate correct phone numbers', () => {
      expect(() => phoneSchema.parse('+254712345678')).not.toThrow();
      expect(() => phoneSchema.parse('254712345678')).not.toThrow();
    });

    it('should reject invalid phone numbers', () => {
      expect(() => phoneSchema.parse('12')).toThrow(); // Too short (min 3 digits total)
      expect(() => phoneSchema.parse('abcd')).toThrow();
      expect(() => phoneSchema.parse('')).toThrow();
      expect(() => phoneSchema.parse('+0123456789')).toThrow(); // Starts with 0 after +
    });
  });

  describe('Date Validation', () => {
    const dateSchema = z.coerce.date();

    it('should validate correct dates', () => {
      expect(() => dateSchema.parse('2024-01-15')).not.toThrow();
      expect(() => dateSchema.parse(new Date())).not.toThrow();
    });

    it('should reject invalid dates', () => {
      expect(() => dateSchema.parse('invalid')).toThrow();
      expect(() => dateSchema.parse('')).toThrow();
    });
  });
});
