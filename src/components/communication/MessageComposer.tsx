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
import { supabase } from "@/integrations/supabase/client.ts";
import { toast } from "sonner";
import { checkRateLimit, recordUsage } from "@/lib/rate-limiting/rateLimitService";

interface MessageComposerProps {
  onSent?: () => void;
}

export function MessageComposer({ onSent }: MessageComposerProps) {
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

      // Send messages
      const promises = recipientIds.map(async (recipientId) => {
        const { error } = await supabase.from("notifications").insert({
          recipient_id: recipientId,
          subject,
          body,
          channel,
          tenant_id: (await supabase.auth.getUser()).data.user?.id,
        });
        if (error) throw error;
      });

      await Promise.all(promises);

      // Record usage
      await recordUsage('message_send', recipientIds.length);

      toast.success(`Message sent to ${recipientIds.length} recipients`);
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
            {recipients.map((id, index) => (
              <Badge key={index} variant="secondary">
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
