import { z } from "zod";

export const messageSchema = z.object({
  message: z.string().min(1, "Message cannot be empty"),
  channel: z.enum(["sms", "email", "whatsapp", "in_app"]),
  recipientId: z.string(),
});

export type MessageFormData = z.infer<typeof messageSchema>;

export interface MessageComposerProps {
  recipientId: string;
  recipientName: string;
  onSent?: () => void;
}
