import { z } from "zod";

export const messageSchema = z.object({
  recipients: z
    .array(z.string().uuid("Invalid recipient ID"))
    .min(1, "At least one recipient is required")
    .max(500, "Cannot send to more than 500 recipients at once"),
  
  subject: z
    .string()
    .trim()
    .min(3, "Subject must be at least 3 characters")
    .max(200, "Subject must be less than 200 characters")
    .regex(/^[a-zA-Z0-9\s.,:;!?'"()-]+$/, "Subject contains invalid characters"),
  
  message: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters")
    .max(5000, "Message must be less than 5000 characters"),
  
  channel: z
    .enum(["email", "sms", "whatsapp", "in_app"], {
      errorMap: () => ({ message: "Please select a valid channel" }),
    }),
  
  priority: z
    .enum(["low", "normal", "high", "urgent"], {
      errorMap: () => ({ message: "Please select a valid priority" }),
    })
    .default("normal"),
  
  scheduled_at: z
    .date()
    .min(new Date(), "Scheduled time must be in the future")
    .optional(),
});

export const bulkMessageSchema = messageSchema.extend({
  recipient_type: z
    .enum(["all_students", "all_parents", "all_staff", "class", "department", "role"], {
      errorMap: () => ({ message: "Please select a valid recipient type" }),
    }),
  
  recipient_filters: z
    .object({
      class_section_id: z.string().uuid().optional(),
      department_id: z.string().uuid().optional(),
      role: z.string().optional(),
    })
    .optional(),
});

export const smsContentSchema = z.object({
  message: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters")
    .max(160, "SMS message must be less than 160 characters"),
  
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, "Invalid phone number format"),
});

export const whatsappContentSchema = z.object({
  message: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters")
    .max(4096, "WhatsApp message must be less than 4096 characters"),
  
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9]{10,15}$/, "Invalid phone number format"),
  
  media_url: z
    .string()
    .url("Invalid media URL")
    .optional()
    .or(z.literal("")),
});

export type MessageFormData = z.infer<typeof messageSchema>;
export type BulkMessageFormData = z.infer<typeof bulkMessageSchema>;
export type SMSContentData = z.infer<typeof smsContentSchema>;
export type WhatsAppContentData = z.infer<typeof whatsappContentSchema>;
