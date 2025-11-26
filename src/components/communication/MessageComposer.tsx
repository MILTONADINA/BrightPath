import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { X, Send, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { checkRateLimit, recordUsage } from "@/lib/rate-limiting/rateLimitService";
import { useSMS } from "@/hooks/useSMS";
import { useWhatsApp } from "@/hooks/useWhatsApp";
import { useAuth } from "@/contexts/AuthContext";

interface MessageComposerProps {
  onSent?: () => void;
}

export function MessageComposer({ onSent }: MessageComposerProps) {
  const { profile } = useAuth();
  const { sendSMSAsync } = useSMS();
  const { sendWhatsAppAsync } = useWhatsApp();
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [channel, setChannel] = useState<"email" | "sms" | "whatsapp">("email");
  const [recipientType, setRecipientType] = useState<"all" | "class" | "individual">("all");
  const [recipients, setRecipients] = useState<string[]>([]);
  const [isSending, setIsSending] = useState(false);

  const handleSend = async () => {
    if (!subject || !body) {
      toast.error("Please fill in all fields");
      return;
    }

    // Check rate limit first
    const estimatedRecipients = recipientType === "all" ? 100 : recipients.length || 1;
    const rateLimit = await checkRateLimit('message_send', estimatedRecipients);
    if (!rateLimit.allowed) {
      toast.error(rateLimit.message || 'Messaging rate limit exceeded');
      return;
    }

    setIsSending(true);
    try {
      // Get recipients based on type
      let recipientIds: string[] = [];

      if (recipientType === "all") {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id");
        recipientIds = profiles?.map(p => p.id) || [];
      } else if (recipientType === "class" && recipients.length > 0) {
        interface EnrollmentWithStudent {
          students: { profile_id: string };
        }
        const { data: enrollments } = await supabase
          .from("enrollments")
          .select("students!inner(profile_id)")
          .eq("class_section_id", recipients[0]);
        recipientIds = (enrollments as EnrollmentWithStudent[] | null)?.map((e) => e.students.profile_id) || [];
      } else {
        recipientIds = recipients;
      }

      // Send messages based on channel
      if (channel === "sms") {
        // Get phone numbers for SMS
        const { data: profiles } = await supabase
          .from("profiles")
          .select("phone")
          .in("id", recipientIds)
          .not("phone", "is", null);

        const phoneNumbers = profiles?.map(p => p.phone).filter(Boolean) as string[] || [];

        if (phoneNumbers.length === 0) {
          toast.error("No phone numbers found for recipients");
          return;
        }

        await sendSMSAsync({
          tenant_id: profile?.tenant_id || "",
          to: phoneNumbers,
          message: body,
        });

        toast.success(`SMS sent to ${phoneNumbers.length} recipients`);
      } else if (channel === "whatsapp") {
        // Get phone numbers for WhatsApp
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, phone")
          .in("id", recipientIds)
          .not("phone", "is", null);

        const phoneNumbers = profiles?.map(p => p.phone).filter(Boolean) as string[] || [];

        if (phoneNumbers.length === 0) {
          toast.error("No phone numbers found for recipients");
          return;
        }

        // Create notification records first
        const notifications = profiles?.map(recipientProfile => ({
          recipient_id: recipientProfile.id,
          sender_id: profile?.id,
          subject,
          body,
          channel: "whatsapp",
          status: "pending",
          tenant_id: profile?.tenant_id,
        })) || [];

        const { data: insertedNotifications } = await supabase
          .from("notifications")
          .insert(notifications)
          .select("id");

        // Send WhatsApp messages
        const result = await sendWhatsAppAsync({
          tenant_id: profile?.tenant_id || "",
          to: phoneNumbers,
          message: body,
          notification_id: insertedNotifications?.[0]?.id,
        });

        if (result?.success && insertedNotifications) {
          // Update notification statuses
          await supabase
            .from("notifications")
            .update({
              status: "sent",
              sent_at: new Date().toISOString(),
            })
            .in("id", insertedNotifications.map(n => n.id));
        }

        toast.success(`WhatsApp message sent to ${phoneNumbers.length} recipients`);
      } else {
        // Email - create notifications
        if (!profile?.tenant_id) {
          throw new Error("User profile not fully loaded");
        }
        const promises = recipientIds.map(async (recipientId) => {
          const { error } = await supabase.from("notifications").insert({
            recipient_id: recipientId,
            body,
            channel,
            subject,
            tenant_id: profile.tenant_id,
          });
          if (error) throw error;
        });

        await Promise.all(promises);
        toast.success(`Email sent to ${recipientIds.length} recipients`);
      }

      // Record usage
      await recordUsage('message_send', recipientIds.length);
      setSubject("");
      setBody("");
      setRecipients([]);
      onSent?.();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      toast.error(`Failed to send: ${message}`);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Compose Message</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="channel">Channel</Label>
            <Select value={channel} onValueChange={(v) => setChannel(v as "email" | "sms" | "whatsapp")}>
              <SelectTrigger id="channel">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="email">Email</SelectItem>
                <SelectItem value="sms">SMS</SelectItem>
                <SelectItem value="whatsapp">WhatsApp</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="recipient-type">Recipients</Label>
            <Select value={recipientType} onValueChange={(v) => setRecipientType(v as "all" | "class" | "individual")}>
              <SelectTrigger id="recipient-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Users</SelectItem>
                <SelectItem value="class">Specific Class</SelectItem>
                <SelectItem value="individual">Individual</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {recipients.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {recipients.map((recipient, index) => (
              <Badge key={`recipient-${recipient}-${index}`} variant="secondary">
                Recipient {index + 1}
                <button
                  className="ml-1"
                  onClick={() => setRecipients(recipients.filter((_, i) => i !== index))}
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="subject">Subject</Label>
          <Input
            id="subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Enter subject"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="body">Message</Label>
          <Textarea
            id="body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Type your message here..."
            rows={6}
          />
        </div>

        <Button
          onClick={handleSend}
          disabled={isSending || !subject || !body}
          className="w-full"
        >
          {isSending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <Send className="mr-2 h-4 w-4" />
              Send Message
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
