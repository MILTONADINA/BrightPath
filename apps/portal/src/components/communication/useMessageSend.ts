import { useEffect } from "react";
import { toast } from "sonner";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { WHATSAPP_CAPABILITY } from "@/lib/communication-channel-capabilities";

/**
 * DEC-MSG: email is not a composer channel. Its only path was POST
 * /notifications, which refuses a person-to-person send (no catalogue role
 * grants communication.message.send), so offering it guaranteed a failure.
 */
export const MESSAGE_CHANNELS = ["sms", "whatsapp"] as const;
export type MessageChannel = (typeof MESSAGE_CHANNELS)[number];

/**
 * Feature 09 FR-028: SMS waits for the owner, and a composed message has no
 * approved governed server dispatch. The browser does not assemble recipients.
 */
export const MESSAGE_SEND_UNAVAILABLE =
  "Sending messages from this screen is not available. It waits for an approved server dispatch of composed messages.";
const NOTICE_ID = "message-send-unavailable";

interface SendMessageParams {
  subject: string;
  body: string;
  channel: MessageChannel;
  recipientType: "all" | "class" | "individual";
  recipients: string[];
}

export function useMessageSend() {
  const { checkAccess: checkFeatureAccess } = useFeatureAccess();

  const smsAccess = checkFeatureAccess("communication.sms");
  const planWhatsAppAccess = checkFeatureAccess("communication.whatsapp");
  const whatsappAccess = WHATSAPP_CAPABILITY.available
    ? planWhatsAppAccess
    : { allowed: false, requiresUpgrade: false, reason: WHATSAPP_CAPABILITY.reason };

  // Shown while the composer is open, before any send is attempted.
  useEffect(() => {
    toast.info(MESSAGE_SEND_UNAVAILABLE, { id: NOTICE_ID, duration: Infinity });
    return () => {
      toast.dismiss(NOTICE_ID);
    };
  }, []);

  /** Refuses before recipients, quota or any provider is touched. */
  const sendMessage = async (_message: SendMessageParams) => {
    toast.info(MESSAGE_SEND_UNAVAILABLE, { id: NOTICE_ID, duration: Infinity });
    return false;
  };

  // The composer shows this in place of a channel that cannot send.
  const sendUnavailable: string | null = "Neither SMS nor WhatsApp can be sent from here.";

  return { sendMessage, smsAccess, whatsappAccess, sendUnavailable };
}
