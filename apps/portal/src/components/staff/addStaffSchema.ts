import * as z from "zod";
import { redeemableInvitationEmailSchema } from "@/lib/invitations/invitationEmail";
import { isStaffRole } from "@/lib/constants/roles";

export const staffSchema = z
  .object({
    full_name: z.string().min(2, "Full name is required"),
    email: redeemableInvitationEmailSchema,
    phone: z.string().optional().or(z.literal("")),
    role: z
      .string()
      .min(1, "Role is required")
      .refine(isStaffRole, "Select a valid staff role"),
    department_id: z.string().optional().nullable(),
    hire_date: z.string().min(1, "Hire date is required"),
  })
  .superRefine((data, ctx) => {
    if (data.role === "hod" && !data.department_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["department_id"],
        message: "Department is required for Head of Department",
      });
    }
  });

export type StaffFormData = z.infer<typeof staffSchema>;
