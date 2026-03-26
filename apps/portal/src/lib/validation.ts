import { z } from "zod";

// Password validation schema with live hints
export const createPasswordSchema = (rules?: {
  min_length?: number;
  require_uppercase?: boolean;
  require_number?: boolean;
  require_symbol?: boolean;
}) => {
  const minLength = rules?.min_length || 8;
  const requireUppercase = rules?.require_uppercase ?? true;
  const requireNumber = rules?.require_number ?? true;
  const requireSymbol = rules?.require_symbol ?? true;

  return z.string()
    .min(minLength, `Password must be at least ${minLength} characters`)
    .refine(
      (val) => !requireUppercase || /[A-Z]/.test(val),
      "Password must contain at least one uppercase letter"
    )
    .refine(
      (val) => !requireNumber || /[0-9]/.test(val),
      "Password must contain at least one number"
    )
    .refine(
      (val) => !requireSymbol || /[^A-Za-z0-9]/.test(val),
      "Password must contain at least one special character"
    );
};

// Student ID validation
export const createStudentIdSchema = (format?: {
  type?: string;
  length?: number;
}) => {
  const length = format?.length || 4;
  return z.string()
    .regex(new RegExp(`^\\d{${length}}$`), `Student ID must be exactly ${length} digits`);
};

// Employee number validation
export const createEmployeeNumberSchema = (format?: {
  min_length?: number;
  max_length?: number;
}) => {
  const minLength = format?.min_length || 4;
  const maxLength = format?.max_length || 10;
  return z.string()
    .min(minLength, `Employee number must be at least ${minLength} characters`)
    .max(maxLength, `Employee number must be at most ${maxLength} characters`)
    .regex(/^[A-Za-z0-9]+$/, "Employee number must be alphanumeric");
};

// Admission number validation
export const createAdmissionNumberSchema = (format?: {
  min_length?: number;
  max_length?: number;
}) => {
  const minLength = format?.min_length || 4;
  const maxLength = format?.max_length || 15;
  return z.string()
    .min(minLength, `Admission number must be at least ${minLength} characters`)
    .max(maxLength, `Admission number must be at most ${maxLength} characters`)
    .regex(/^[A-Za-z0-9-]+$/, "Admission number must be alphanumeric (hyphens allowed)");
};

// Phone number validation
export const phoneSchema = z.string()
  .regex(/^\+?[1-9]\d{1,14}$/, "Please enter a valid phone number in E.164 format (e.g., +254712345678)")
  .optional()
  .or(z.literal(""));

// Email validation with domain restriction
export const createEmailSchema = (domainValidation?: {
  enabled?: boolean;
  domains?: string[];
}) => {
  const schema = z.string().email("Please enter a valid email address");
  
  if (domainValidation?.enabled && domainValidation?.domains?.length) {
    return schema.refine(
      (email) => {
        const domain = email.split('@')[1];
        return domainValidation.domains!.some(d => domain?.endsWith(d));
      },
      `Email must be from an approved domain (${domainValidation.domains.join(', ')})`
    );
  }
  
  return schema;
};

// Helper to get password strength
export function getPasswordStrength(password: string): {
  score: number;
  label: string;
  color: string;
} {
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  if (score <= 2) return { score, label: "Weak", color: "text-destructive" };
  if (score <= 3) return { score, label: "Fair", color: "text-warning" };
  if (score <= 4) return { score, label: "Good", color: "text-success" };
  return { score, label: "Strong", color: "text-success" };
}

// Helper to check password requirements
export function checkPasswordRequirements(password: string, rules?: {
  min_length?: number;
  require_uppercase?: boolean;
  require_number?: boolean;
  require_symbol?: boolean;
}) {
  const minLength = rules?.min_length || 8;
  const requireUppercase = rules?.require_uppercase ?? true;
  const requireNumber = rules?.require_number ?? true;
  const requireSymbol = rules?.require_symbol ?? true;

  return {
    minLength: { met: password.length >= minLength, label: `At least ${minLength} characters` },
    uppercase: { met: !requireUppercase || /[A-Z]/.test(password), label: "One uppercase letter" },
    number: { met: !requireNumber || /[0-9]/.test(password), label: "One number" },
    symbol: { met: !requireSymbol || /[^A-Za-z0-9]/.test(password), label: "One special character" },
  };
}
