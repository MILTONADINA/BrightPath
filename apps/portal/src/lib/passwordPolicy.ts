import { z } from "zod";
import {
  countPasswordSpecialCharacters,
  PASSWORD_MIN_LENGTH,
} from "./auth/password-schema";

export interface PasswordPolicyConfig {
  minLength: number;
  requireUppercase: boolean;
  requireLowercase: boolean;
  requireNumbers: boolean;
  requireSpecialChars: boolean;
  minSpecialChars?: number;
  preventCommonPasswords?: boolean;
  preventUserInfo?: boolean;
}

const DEFAULT_POLICY: PasswordPolicyConfig = {
  minLength: PASSWORD_MIN_LENGTH,
  requireUppercase: true,
  requireLowercase: true,
  requireNumbers: true,
  requireSpecialChars: true,
  minSpecialChars: 1,
  preventCommonPasswords: true,
  preventUserInfo: true,
};

const COMMON_PASSWORDS = [
  "password", "123456", "12345678", "qwerty", "abc123", "monkey", 
  "1234567", "letmein", "trustno1", "dragon", "baseball", "111111",
  "iloveyou", "master", "sunshine", "ashley", "bailey", "passw0rd"
];

export function createPasswordSchema(
  policy: Partial<PasswordPolicyConfig> = {},
  userInfo?: { name?: string; email?: string }
) {
  const config = { ...DEFAULT_POLICY, ...policy };
  let schema: z.ZodType<string> = z.string().min(config.minLength, {
    message: `Password must be at least ${config.minLength} characters`,
  });

  // Custom refinements
  schema = schema.refine(
    (password) => {
      if (!config.requireUppercase) return true;
      return /[A-Z]/.test(password);
    },
    { message: "Password must contain at least one uppercase letter" }
  );

  schema = schema.refine(
    (password) => {
      if (!config.requireLowercase) return true;
      return /[a-z]/.test(password);
    },
    { message: "Password must contain at least one lowercase letter" }
  );

  schema = schema.refine(
    (password) => {
      if (!config.requireNumbers) return true;
      return /\d/.test(password);
    },
    { message: "Password must contain at least one number" }
  );

  schema = schema.refine(
    (password) => {
      if (!config.requireSpecialChars) return true;
      return countPasswordSpecialCharacters(password) >= (config.minSpecialChars || 1);
    },
    { 
      message: `Password must contain at least ${config.minSpecialChars || 1} special character(s)` 
    }
  );

  if (config.preventCommonPasswords) {
    schema = schema.refine(
      (password) => {
        const lowerPassword = password.toLowerCase();
        return !COMMON_PASSWORDS.some(common => lowerPassword.includes(common));
      },
      { message: "Password is too common. Please choose a stronger password" }
    );
  }

  if (config.preventUserInfo && userInfo) {
    schema = schema.refine(
      (password) => {
        const lowerPassword = password.toLowerCase();
        if (userInfo.name) {
          const nameParts = userInfo.name.toLowerCase().split(/\s+/);
          if (nameParts.some(part => part.length > 2 && lowerPassword.includes(part))) {
            return false;
          }
        }
        if (userInfo.email) {
          const emailUser = userInfo.email.split('@')[0].toLowerCase();
          if (emailUser.length > 2 && lowerPassword.includes(emailUser)) {
            return false;
          }
        }
        return true;
      },
      { message: "Password should not contain your name or email" }
    );
  }

  return schema;
}

export function calculatePasswordStrength(password: string): {
  score: number;
  feedback: string[];
  strength: 'weak' | 'fair' | 'good' | 'strong';
} {
  let score = 0;
  const feedback: string[] = [];

  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (password.length >= 16) score += 1;

  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) {
    score += 1;
  } else {
    feedback.push("Mix uppercase and lowercase letters");
  }

  if (/\d/.test(password)) {
    score += 1;
  } else {
    feedback.push("Add numbers");
  }

  if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    score += 1;
  } else {
    feedback.push("Add special characters");
  }

  if (COMMON_PASSWORDS.some(common => password.toLowerCase().includes(common))) {
    score = Math.max(0, score - 2);
    feedback.push("Avoid common words");
  }

  const strength = score <= 2 ? 'weak' : score <= 4 ? 'fair' : score <= 5 ? 'good' : 'strong';

  return { score, feedback, strength };
}
