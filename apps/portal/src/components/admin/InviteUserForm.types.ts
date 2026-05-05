/**
 * Validation schema and inferred type for InviteUserForm.
 * Extracted from InviteUserForm.tsx to keep that file as a
 * component-only export (required by react-refresh/only-export-components).
 */

import * as z from "zod";

export const inviteSchema = z.object({
  username: z
    .string()
    .min(4, "Username must be at least 4 characters")
    .max(32, "Username must be at most 32 characters")
    .regex(
      /^[a-zA-Z0-9._-]+$/,
      "Username can only contain letters, numbers, dots, underscores, and hyphens"
    ),
  display_name: z.string().min(2, "Display name is required"),
  email: z.string().email("Valid email required").optional().or(z.literal("")),
  phone: z.string().optional(),
  role: z.string().min(1, "Role is required"),
  tenant_note: z.string().optional(),
});

export type InviteFormData = z.infer<typeof inviteSchema>;
