import { z } from "zod";

import { strongPasswordSchema } from "@/lib/auth/password-schema";

export const identityPasswordSchema = z.object({
  password: strongPasswordSchema,
  confirmPassword: z.string(),
  enableMFA: z.boolean(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

export type PasswordForm = z.infer<typeof identityPasswordSchema>;
