import { backendApi } from "@/lib/backend-api";
import {
  fetchClassEnrollmentIds,
  fetchProfilePhoneNumbers,
  createBulkNotificationRecords,
} from "@/lib/api/communication";
import { toast } from "sonner";
import {
  checkRateLimit,
  recordUsage,
} from "@/lib/rate-limiting/rateLimitService";
import { useSMS } from "@/hooks/useSMS";
import { useWhatsApp } from "@/hooks/useWhatsApp";
import { useAuth } from "@/contexts/AuthContext";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { prodConsole } from "@/lib/production-logger";
import { WHATSAPP_CAPABILITY } from "@/lib/communication-channel-capabilities";

/**
 * DEC-MSG: email is not a composer channel. Its only path was POST
 * /notifications, which refuses a person-to-person send (no catalogue role
 * grants communication.message.send), so offering it guaranteed a failure.
 */
export const MESSAGE_CHANNELS = ["sms", "whatsapp"] as const;
export type MessageChannel = (typeof MESSAGE_CHANNELS)[number];

interface SendMessageParams {
  subject: string;
  body: string;
  channel: MessageChannel;
  recipientType: "all" | "class" | "individual";
  recipients: string[];
}

export function useMessageSend() {
  const { profile } = useAuth();
  const { sendSMSAsync } = useSMS();
  const { sendWhatsAppAsync } = useWhatsApp();
  const { checkAccess: checkFeatureAccess } = useFeatureAccess();

  const smsAccess = checkFeatureAccess("communication.sms");
  const planWhatsAppAccess = checkFeatureAccess("communication.whatsapp");
  const whatsappAccess = WHATSAPP_CAPABILITY.available
    ? planWhatsAppAccess
    : { allowed: false, requiresUpgrade: false, reason: WHATSAPP_CAPABILITY.reason };

  const sendMessage = async ({ subject, body, channel, recipientType, recipients }: SendMessageParams) => {
    if (!subject || !body) {
      toast.error("Please fill in all fields");
      return false;
    }

    if (!MESSAGE_CHANNELS.includes(channel)) {
      toast.error("Email sending is not available here. Please use SMS or WhatsApp.");
      return false;
    }

    if (channel === "whatsapp" && !WHATSAPP_CAPABILITY.available) {
      toast.error(WHATSAPP_CAPABILITY.reason);
      return false;
    }

    // Check plan entitlements for SMS/WhatsApp
    if (channel === "sms") {
      const smsCheck = checkFeatureAccess("communication.sms");
      if (!smsCheck.allowed) {
        toast.error(
          smsCheck.requiresUpgrade
            ? "SMS messaging is not available on your current plan. Please upgrade to Basic plan or higher."
            : smsCheck.reason || "SMS messaging is not available"
        );
        return false;
      }
    } else if (channel === "whatsapp") {
      const whatsappCheck = whatsappAccess;
      if (!whatsappCheck.allowed) {
        toast.error(
          whatsappCheck.requiresUpgrade
            ? "WhatsApp messaging is not available on your current plan. Please upgrade to Pro plan or higher."
            : whatsappCheck.reason || "WhatsApp messaging is not available"
        );
        return false;
      }
    }

    // Get recipients based on type
    let recipientIds: string[] = [];

    if (recipientType === "all") {
      try {
        // Tenant-scoped (ADMIN/PRINCIPAL/OWNER). /users/profiles does not
        // exist — it matches @Get(':id') and fails ParseUUIDPipe (400).
        const response = await backendApi.get("/users/profiles-with-roles");
        recipientIds = response.data?.map((p: { id: string }) => p.id) || [];
      } catch (error) {
        prodConsole.error('Failed to fetch all profiles:', error);
        toast.error("Failed to load recipients. Please try again.");
        return false;
      }
      if (recipientIds.length === 0) {
        toast.error("No recipients found to send this message to.");
        return false;
      }
    } else if (recipientType === "class" && recipients.length > 0) {
      recipientIds = await fetchClassEnrollmentIds(recipients[0]);
    } else {
      recipientIds = recipients;
    }

    if (recipientIds.length === 0) {
      toast.error("No recipients found to send this message to.");
      return false;
    }

    // Resolve the exact recipient count before reserving quota. The reservation
    // is durable and idempotent, and MUST complete before any provider or
    // notification effect is attempted.
    const rateLimit = await checkRateLimit("message_send", recipientIds.length);
    if (!rateLimit.allowed) {
      toast.error(
        rateLimit.message ||
          "You have reached your messaging limit. Please try again later or contact support to upgrade your plan."
      );
      return false;
    }
    const reservationKey = `message-send:${crypto.randomUUID()}`;
    await recordUsage("message_send", recipientIds.length, reservationKey);

    // Send messages based on channel
    if (channel === "sms") {
      await sendSmsMessages(recipientIds, body);
    } else {
      await sendWhatsAppMessages(recipientIds, subject, body);
    }

    return true;
  };

  const sendSmsMessages = async (recipientIds: string[], body: string) => {
    const profiles = await fetchProfilePhoneNumbers(recipientIds);

    if (!profiles || profiles.length === 0) {
      toast.error("No valid recipients found for SMS. Please ensure recipients have phone numbers.");
      throw new Error("No valid SMS recipients");
    }

    const phoneNumbers = profiles
      .map((p) => p.phone)
      .filter((phone): phone is string => Boolean(phone && typeof phone === "string"));

    if (phoneNumbers.length === 0) {
      toast.error("No phone numbers found for the selected recipients.");
      throw new Error("No phone numbers found");
    }

    try {
      await sendSMSAsync({
        tenant_id: profile?.tenant_id || "",
        to: phoneNumbers,
        message: body,
      });
      toast.success(`SMS sent successfully to ${phoneNumbers.length} recipient${phoneNumbers.length !== 1 ? "s" : ""}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      if (errorMessage.includes("quota") || errorMessage.includes("limit")) {
        toast.error("You have reached your SMS quota for this month. Please upgrade your plan or contact support.");
      } else {
        toast.error(`Failed to send SMS: ${errorMessage}`);
      }
      throw error;
    }
  };

  const sendWhatsAppMessages = async (recipientIds: string[], subject: string, body: string) => {
    const profiles = await fetchProfilePhoneNumbers(recipientIds);

    if (!profiles || profiles.length === 0) {
      toast.error("No valid recipients found for WhatsApp. Please ensure recipients have phone numbers.");
      throw new Error("No valid WhatsApp recipients");
    }

    const phoneNumbers = (profiles?.map((p) => p.phone).filter(Boolean) as string[]) || [];

    if (phoneNumbers.length === 0) {
      toast.error("No phone numbers found for the selected recipients.");
      throw new Error("No phone numbers found");
    }

    const notifications = profiles.map((recipientProfile) => ({
      user_id: recipientProfile.id,
      title: subject,
      message: body,
      type: "whatsapp",
      tenant_id: profile?.tenant_id,
      data: {
        sender_id: profile?.id,
        status: "pending",
        original_channel: "whatsapp",
      },
    }));

    const insertedNotifications = await createBulkNotificationRecords(notifications);

    await sendWhatsAppAsync({
      tenant_id: profile?.tenant_id || "",
      to: phoneNumbers,
      message: body,
      notification_id: insertedNotifications?.[0]?.id,
    });

    // Provider delivery state is persisted only by the trusted dispatch/webhook
    // path. A browser sender must not author recipient notification status.

    toast.success(
      `WhatsApp message sent successfully to ${phoneNumbers.length} recipient${phoneNumbers.length !== 1 ? "s" : ""}`
    );
  };

  return { sendMessage, smsAccess, whatsappAccess };
}
