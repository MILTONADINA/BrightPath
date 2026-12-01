import { z } from 'zod';

/** Validation of the edit-user form (name, read-only sign-in email, optional E.164 phone). */
export const userEditSchema = z.object({
  full_name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name too long'),
  // The email is the sign-in identity and is read-only here (INV-TENANCY-026);
  // an empty value (a profile without an email) is sent as no change.
  email: z.union([
    z.literal(''),
    z.string().trim().email('Invalid email address').max(255, 'Email too long'),
  ]),
  phone: z
    .string()
    .trim()
    .optional()
    .refine((value) => {
      if (!value) return true;
      return /^\+?[1-9]\d{1,14}$/.test(value);
    }, 'Invalid phone number format'),
});
