/**
 * Message Composer with Consent Checks
 * Enforces channel consent before sending
 */

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { consentService, MessageChannel } from "@/lib/consents/consentService";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { useSMS } from "@/hooks/useSMS";
import { useWhatsApp } from "@/hooks/useWhatsApp";

const messageSchema = z.object({
  message: z.string().min(1, "Message cannot be empty"),
  channel: z.enum(["sms", "email", "whatsapp", "in_app"]),
  recipientId: z.string(),
});

type MessageFormData = z.infer<typeof messageSchema>;

interface MessageComposerProps {
  recipientId: string;
  recipientName: string;
  onSent?: () => void;
}

export function MessageComposer({
  recipientId,
  recipientName,
  onSent,
}: MessageComposerProps) {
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
      const channel = data.channel;
      const messageText = data.message;

      if (channel === "in_app") {
        // Store in-app message in messages table
        const { error } = await supabase.from("messages").insert({
          tenant_id: profile.tenant_id,
          sender_id: profile.id,
          recipient_ids: [recipientId],
          subject: `Message from ${profile.full_name || "User"}`,
          body: messageText,
          priority: "normal",
          read: false,
        });

        if (error) throw error;

        toast({
          title: "Message sent",
          description: `In-app message sent to ${recipientName}`,
        });
      } else if (channel === "sms") {
        // Get recipient phone number
        const { data: recipientProfile, error: profileError } = await supabase
          .from("profiles")
          .select("phone")
          .eq("id", recipientId)
          .single();

        if (profileError || !recipientProfile?.phone) {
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
        // Get recipient phone number
        const { data: recipientProfile, error: profileError } = await supabase
          .from("profiles")
          .select("phone")
          .eq("id", recipientId)
          .single();

        if (profileError || !recipientProfile?.phone) {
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
        // Get recipient email
        const { data: recipientProfile, error: profileError } = await supabase
          .from("profiles")
          .select("email")
          .eq("id", recipientId)
          .single();

        if (profileError || !recipientProfile?.email) {
          throw new Error("Recipient email not found");
        }

        // Send email via edge function
        const { data: emailData, error: emailError } = await supabase.functions.invoke("send-email", {
          body: {
            tenant_id: profile.tenant_id,
            to: recipientProfile.email,
            subject: `Message from ${profile.full_name || "User"}`,
            body: messageText,
            html: messageText.replace(/\n/g, "<br>"),
          },
        });

        if (emailError) throw emailError;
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
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <div>
          <p className="text-sm font-medium">To: {recipientName}</p>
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
                  <SelectItem value="whatsapp">WhatsApp</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {isChecking && (
          <Alert>
            <Loader2 className="h-4 w-4 animate-spin" />
            <AlertDescription>Checking consent status...</AlertDescription>
          </Alert>
        )}

        {consentStatus && !isChecking && (
          <Alert variant={consentStatus.canSend ? "default" : "destructive"}>
            {consentStatus.canSend ? (
              <CheckCircle2 className="h-4 w-4" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            <AlertDescription>
              {consentStatus.canSend ? (
                <>
                  Can send via {consentStatus.channel}
                  {consentStatus.reason && (
                    <span className="text-muted-foreground"> ({consentStatus.reason})</span>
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
                  className="min-h-[100px]"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button
          type="submit"
          disabled={isSending || !consentStatus?.canSend}
        >
          {isSending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Send Message
        </Button>
      </form>
    </Form>
  );
}
