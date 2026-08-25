import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/useToast";
import { consentService, MessageChannel } from "@/lib/consents/consentService";
import { useAuth } from "@/contexts/AuthContext";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { backendApi } from "@/lib/backend-api";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
import { useSMS } from "@/hooks/useSMS";
import { useWhatsApp } from "@/hooks/useWhatsApp";
import { Box } from "@mui/material";
import { WHATSAPP_CAPABILITY } from "@/lib/communication-channel-capabilities";
import {
  messageSchema,
  type MessageComposerProps,
  type MessageFormData,
} from "./message-composer.schema";

export function MessageComposer({ recipientId, recipientName, onSent }: MessageComposerProps) {
  const [isChecking, setIsChecking] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [consentStatus, setConsentStatus] = useState<{
    canSend: boolean;
    channel: MessageChannel;
    reason?: string;
  } | null>(null);
  const { toast } = useToast();
  const { profile } = useAuth();
  const { sendSMSAsync } = useSMS();
  const { sendWhatsAppAsync } = useWhatsApp();
  const whatsappCapability = WHATSAPP_CAPABILITY;

  const form = useForm<MessageFormData>({
    resolver: zodResolver(messageSchema),
    defaultValues: {
      message: "",
      channel: "in_app",
      recipientId,
    },
  });

  const selectedChannel = form.watch("channel") as MessageChannel;

  const checkConsent = async (channel: MessageChannel) => {
    if (!profile?.tenant_id) return;
    if (channel === "whatsapp" && !whatsappCapability.available) {
      setConsentStatus(null);
      toast({
        title: "WhatsApp unavailable",
        description: whatsappCapability.reason,
        variant: "destructive",
      });
      return;
    }

    setIsChecking(true);
    try {
      const result = await consentService.checkConsentWithFallback(
        recipientId,
        channel,
        profile.tenant_id
      );
      setConsentStatus(result);
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error checking consent:", error);
      toast({
        title: "Error",
        description: "Failed to check consent status",
        variant: "destructive",
      });
    } finally {
      setIsChecking(false);
    }
  };

  const onSubmit = async (data: MessageFormData) => {
    if (!consentStatus?.canSend || !profile?.tenant_id) {
      toast({
        title: "Cannot send",
        description: "Recipient has not consented to this channel",
        variant: "destructive",
      });
      return;
    }

    setIsSending(true);
    try {
      // R74: send over the VERIFIED consented channel, not the raw selection (else an SMS reaches an email-only-consented recipient — consentStatus.channel is what the banner shows).
      const channel = consentStatus.channel;
      const messageText = data.message;

      if (channel === "in_app") {
        // Resolve/create the direct conversation (server dedups + JWT-derives), then send.
        const convResponse = await backendApi.post<{ id: string }>("/conversations", {
          type: "direct",
          participant_ids: [recipientId],
        });
        await backendApi.post(`/conversations/${convResponse.data.id}/messages`, {
          content: messageText,
          message_type: "text",
          clientMessageId: crypto.randomUUID(),
        });

        toast({
          title: "Message sent",
          description: `In-app message sent to ${recipientName}`,
        });
      } else if (channel === "sms") {
        // Get recipient phone number via API
        const recipientResponse = await backendApi.get(`/users/${recipientId}`);
        const recipientProfile = recipientResponse.data;

        if (!recipientProfile?.phone) {
          throw new Error("Recipient phone number not found");
        }

        // Send SMS via edge function
        await sendSMSAsync({
          tenant_id: profile.tenant_id,
          to: recipientProfile.phone,
          message: messageText,
        });

        toast({
          title: "SMS sent",
          description: `SMS sent to ${recipientName}`,
        });
      } else if (channel === "whatsapp") {
        // Get recipient phone number via API
        const recipientResponse = await backendApi.get(`/users/${recipientId}`);
        const recipientProfile = recipientResponse.data;

        if (!recipientProfile?.phone) {
          throw new Error("Recipient phone number not found");
        }

        // Send WhatsApp message via edge function
        await sendWhatsAppAsync({
          tenant_id: profile.tenant_id,
          to: recipientProfile.phone,
          message: messageText,
        });

        toast({
          title: "WhatsApp message sent",
          description: `WhatsApp message sent to ${recipientName}`,
        });
      } else if (channel === "email") {
        // Get recipient email via API
        const recipientResponse = await backendApi.get(`/users/${recipientId}`);
        const recipientProfile = recipientResponse.data;

        if (!recipientProfile?.email) {
          throw new Error("Recipient email not found");
        }

        // Send email via edge function
        const emailData = await invokeEdgeFunction<{ success: boolean; error?: string }>("send-email", {
          tenant_id: profile.tenant_id,
          to: recipientProfile.email,
          subject: `Message from ${profile.full_name || "User"}`,
          body: messageText,
          html: messageText.replace(/\n/g, "<br>"),
        });

        if (!emailData?.success) {
          throw new Error(emailData?.error || "Failed to send email");
        }

        toast({
          title: "Email sent",
          description: `Email sent to ${recipientName}`,
        });
      }

      // Reset form
      form.reset();
      setConsentStatus(null);
      onSent?.();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to send message";
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error sending message:", error);
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Form {...form}>
      <Box component="form" onSubmit={form.handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <div>
          <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>To: {recipientName}</Box>
        </div>

        <FormField
          control={form.control}
          name="channel"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Channel</FormLabel>
              <Select
                onValueChange={(value) => {
                  field.onChange(value);
                  setConsentStatus(null); // R74: clear stale prior-channel result
                  checkConsent(value as MessageChannel);
                }}
                defaultValue={field.value}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select channel" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="in_app">In-App</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="sms">SMS</SelectItem>
                  <SelectItem value="whatsapp" disabled={!whatsappCapability.available}>
                    WhatsApp {!whatsappCapability.available && "(Unavailable)"}
                  </SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {isChecking && (
          <Alert>
            <CircularProgress size={16} />
            <AlertDescription>Checking consent status...</AlertDescription>
          </Alert>
        )}

        {consentStatus && !isChecking && (
          <Alert variant={consentStatus.canSend ? "default" : "destructive"}>
            {consentStatus.canSend ? (
              <CheckCircleIcon sx={{ height: 16, width: 16 }} />
            ) : (
              <ErrorIcon sx={{ height: 16, width: 16 }} />
            )}
            <AlertDescription>
              {consentStatus.canSend ? (
                <>
                  Can send via {consentStatus.channel}
                  {consentStatus.reason && (
                    <Box component="span" sx={{ color: 'text.secondary' }}> ({consentStatus.reason})</Box>
                  )}
                </>
              ) : (
                <>Recipient has not consented to {selectedChannel}</>
              )}
            </AlertDescription>
          </Alert>
        )}

        <FormField
          control={form.control}
          name="message"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Message</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Type your message here..."
                  sx={{ minHeight: '100px' }}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button
          type="submit"
          disabled={isSending || isChecking || !consentStatus?.canSend}
        >
          {isSending && <CircularProgress size={16} sx={{ mr: 1 }} />}
          Send Message
        </Button>
      </Box>
    </Form>
  );
}
