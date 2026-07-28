/**
 * Validation schema and inferred type for InviteUserForm.
 * Extracted from InviteUserForm.tsx to keep that file as a
 * component-only export (required by react-refresh/only-export-components).
 */

import * as z from "zod";
import { redeemableInvitationEmailSchema } from "@/lib/invitations/invitationEmail";

export const inviteUsernameSchema = z
  .string()
  .regex(
    /^[a-zA-Z0-9_]{3,20}$/,
    "Username must be 3-20 characters, alphanumeric or underscore"
  );

export const inviteSchema = z.object({
  username: inviteUsernameSchema,
  display_name: z.string().min(2, "Display name is required"),
  email: redeemableInvitationEmailSchema,
  phone: z.string().optional(),
  role: z.string().min(1, "Role is required"),
  tenant_note: z.string().optional(),
});

export type InviteFormData = z.infer<typeof inviteSchema>;
