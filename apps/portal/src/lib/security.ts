/**
 * Security utilities for input validation and sanitization
 */

import { z } from "zod";

/**
 * Sanitize string input by removing potentially harmful characters
 */
export function sanitizeString(input: string): string {
  return input
    .trim()
    .replace(/[<>]/g, "") // Remove < and > to prevent HTML injection
    .replace(/javascript:/gi, "") // Remove javascript: protocol
    .replace(/on\w+=/gi, ""); // Remove event handlers like onclick=
}

/**
 * Validate email format
 */
export function isValidEmail(email: string): boolean {
  const emailSchema = z.string().email();
  return emailSchema.safeParse(email).success;
}

/**
 * Validate phone number (Kenyan format)
 */
export function isValidPhone(phone: string): boolean {
  const phoneRegex = /^(\+254|0)[17]\d{8}$/;
  return phoneRegex.test(phone);
}

/**
 * Sanitize and validate URL
 */
export function sanitizeUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    // Only allow http and https protocols
    if (!["http:", "https:"].includes(parsed.protocol)) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Rate limiting helper
 */
export class RateLimiter {
  private requests: Map<string, number[]> = new Map();

  constructor(
    private maxRequests: number,
    private windowMs: number
  ) {}

  isAllowed(key: string): boolean {
    const now = Date.now();
    const requests = this.requests.get(key) || [];

    // Remove old requests outside the window
    const validRequests = requests.filter((time) => now - time < this.windowMs);

    if (validRequests.length >= this.maxRequests) {
      return false;
    }

    validRequests.push(now);
    this.requests.set(key, validRequests);
    return true;
  }

  reset(key: string) {
    this.requests.delete(key);
  }
}

/**
 * Password strength validator
 */
export function validatePasswordStrength(password: string): {
  isValid: boolean;
  score: number;
  feedback: string[];
} {
  const feedback: string[] = [];
  let score = 0;

  if (password.length >= 8) score++;
  else feedback.push("Password must be at least 8 characters");

  if (password.length >= 12) score++;

  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  else feedback.push("Include both uppercase and lowercase letters");

  if (/\d/.test(password)) score++;
  else feedback.push("Include at least one number");

  if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) score++;
  else feedback.push("Include at least one special character");

  // Check for common patterns
  const commonPatterns = [
    /(.)\1{2,}/, // Repeated characters (aaa, 111, etc.)
    /^(password|12345678|qwerty|admin|letmein)/i, // Common passwords
    /^[0-9]+$/, // Only numbers
    /^[a-z]+$/i, // Only letters
  ];

  for (const pattern of commonPatterns) {
    if (pattern.test(password)) {
      score = Math.max(0, score - 1);
      feedback.push("Avoid common patterns");
      break;
    }
  }

  return {
    isValid: score >= 4,
    score,
    feedback,
  };
}

/**
 * Escape SQL-like wildcards in search strings
 */
export function escapeSQLWildcards(str: string): string {
  return str.replace(/[_%]/g, "\\$&");
}

/**
 * Generate secure random token
 */
export function generateSecureToken(length: number = 32): string {
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Generate a cryptographically-secure temporary password.
 *
 * Uses crypto.getRandomValues() (CSPRNG) rather than Math.random() so the
 * emitted credential is not predictable. Guarantees the policy mix
 * (lowercase, uppercase, digit, special) regardless of the random draw.
 */
export function generateTempPassword(length: number = 18): string {
  const lowers = "abcdefghijkmnpqrstuvwxyz";
  const uppers = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const digits = "23456789";
  const specials = "!@#$%^&*";
  const all = lowers + uppers + digits + specials;

  const pick = (set: string, count: number): string => {
    const bytes = new Uint8Array(count);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => set[b % set.length]).join("");
  };

  // Guarantee at least one of each policy class, then fill the remainder.
  const required = pick(lowers, 1) + pick(uppers, 1) + pick(digits, 1) + pick(specials, 1);
  const remaining = pick(all, Math.max(0, length - required.length));
  const chars = (required + remaining).split("");

  // Fisher-Yates shuffle with CSPRNG so the required classes are not positional.
  const shuffleBytes = new Uint8Array(chars.length);
  crypto.getRandomValues(shuffleBytes);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = shuffleBytes[i] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join("");
}