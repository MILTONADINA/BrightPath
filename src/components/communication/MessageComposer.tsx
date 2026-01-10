import { useState } from "react";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CancelIcon from "@mui/icons-material/Cancel";
import CheckIcon from "@mui/icons-material/Check";
import CircularProgress from "@mui/material/CircularProgress";
import CloseIcon from "@mui/icons-material/Close";
import SendIcon from "@mui/icons-material/Send";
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
import { backendApi } from "@/lib/backend-api";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  checkRateLimit,
  recordUsage,
} from "@/lib/rate-limiting/rateLimitService";
import { useSMS } from "@/hooks/useSMS";
import { useWhatsApp } from "@/hooks/useWhatsApp";
import { useAuth } from "@/contexts/AuthContext";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";

interface MessageComposerProps {
  onSent?: () => void;
}

export function MessageComposer({ onSent }: MessageComposerProps) {
  const { profile } = useAuth();
  const { sendSMSAsync } = useSMS();
  const { sendWhatsAppAsync } = useWhatsApp();
  const { checkAccess: checkFeatureAccess } = useFeatureAccess();
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [channel, setChannel] = useState<"email" | "sms" | "whatsapp">("email");
  const [recipientType, setRecipientType] = useState<
    "all" | "class" | "individual"
  >("all");
  const [recipients, setRecipients] = useState<string[]>([]);
  const [isSending, setIsSending] = useState(false);
  
  // AI Suggestion state
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [showAiSuggestion, setShowAiSuggestion] = useState(false);
  
  // AI suggestion handler
  const handleAiSuggest = async () => {
    if (!subject) {
      toast.error("Please enter a subject first to help AI generate a relevant message.");
      return;
    }
    
    setIsGeneratingAI(true);
    setAiSuggestion(null);
    
    try {
      const data = await invokeEdgeFunction<{ suggestion?: string }>('ai-suggest-message', {
        context: subject,
        message_type: channel === 'sms' ? 'sms' : 'email',
        recipient_type: recipientType,
        tone: 'professional',
        language: 'en',
      });
      
      if (data?.suggestion) {
        setAiSuggestion(data.suggestion);
        setShowAiSuggestion(true);
      } else {
        toast.error("AI couldn't generate a suggestion. Please try again.");
      }
    } catch (error) {
      console.error('AI suggestion error:', error);
      toast.error("Failed to generate AI suggestion. Please try again.");
    } finally {
      setIsGeneratingAI(false);
    }
  };
  
  const handleUseAiSuggestion = () => {
    if (aiSuggestion) {
      setBody(aiSuggestion);
      setShowAiSuggestion(false);
      setAiSuggestion(null);
      toast.success("AI suggestion applied! Feel free to edit it.");
    }
  };
  
  const handleDismissAiSuggestion = () => {
    setShowAiSuggestion(false);
    setAiSuggestion(null);
  };

  // Check feature access
  const smsAccess = checkFeatureAccess("communication.sms");
  const whatsappAccess = checkFeatureAccess("communication.whatsapp");

  const handleSend = async () => {
    if (!subject || !body) {
      toast.error("Please fill in all fields");
      return;
    }

    // Check plan entitlements for SMS/WhatsApp
    if (channel === "sms") {
      const smsAccess = checkFeatureAccess("communication.sms");
      if (!smsAccess.allowed) {
        toast.error(
          smsAccess.requiresUpgrade
            ? "SMS messaging is not available on your current plan. Please upgrade to Basic plan or higher."
            : smsAccess.reason || "SMS messaging is not available"
        );
        return;
      }
    } else if (channel === "whatsapp") {
      const whatsappAccess = checkFeatureAccess("communication.whatsapp");
      if (!whatsappAccess.allowed) {
        toast.error(
          whatsappAccess.requiresUpgrade
            ? "WhatsApp messaging is not available on your current plan. Please upgrade to Pro plan or higher."
            : whatsappAccess.reason || "WhatsApp messaging is not available"
        );
        return;
      }
    }

    // Check rate limit first
    const estimatedRecipients =
      recipientType === "all" ? 100 : recipients.length || 1;
    const rateLimit = await checkRateLimit("message_send", estimatedRecipients);
    if (!rateLimit.allowed) {
      toast.error(
        rateLimit.message ||
          "You have reached your messaging limit. Please try again later or contact support to upgrade your plan."
      );
      return;
    }

    setIsSending(true);
    try {
      // Get recipients based on type
      let recipientIds: string[] = [];

      if (recipientType === "all") {
        // Use backend API for getting all profiles
        try {
          const response = await backendApi.get("/users/profiles");
          recipientIds = response.data?.map((p: { id: string }) => p.id) || [];
        } catch (error) {
          console.error('Failed to fetch all profiles:', error);
          recipientIds = [];
        }
      } else if (recipientType === "class" && recipients.length > 0) {
        interface EnrollmentWithStudent {
          students: { profile_id: string };
        }
        const { data: enrollments } = await supabase
          .from("student_enrollments")
          .select("students!inner(profile_id)")
          .eq("class_section_id", recipients[0]);
        recipientIds =
          (enrollments as EnrollmentWithStudent[] | null)?.map(
            (e) => e.students.profile_id
          ) || [];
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

        if (!profiles || profiles.length === 0) {
          toast.error(
            "No valid recipients found for SMS. Please ensure recipients have phone numbers."
          );
          setIsSending(false);
          return;
        }

        const phoneNumbers = profiles
          .map((p) => p.phone)
          .filter((phone): phone is string =>
            Boolean(phone && typeof phone === "string")
          );

        if (phoneNumbers.length === 0) {
          toast.error(
            "No phone numbers found for the selected recipients. Please ensure recipients have phone numbers in their profiles."
          );
          setIsSending(false);
          return;
        }

        try {
          await sendSMSAsync({
            tenant_id: profile?.tenant_id || "",
            to: phoneNumbers,
            message: body,
          });
          toast.success(
            `SMS sent successfully to ${phoneNumbers.length} recipient${
              phoneNumbers.length !== 1 ? "s" : ""
            }`
          );
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : "Unknown error";
          if (
            errorMessage.includes("quota") ||
            errorMessage.includes("limit")
          ) {
            toast.error(
              "You have reached your SMS quota for this month. Please upgrade your plan or contact support."
            );
          } else {
            toast.error(`Failed to send SMS: ${errorMessage}`);
          }
          throw error;
        }
      } else if (channel === "whatsapp") {
        // Get phone numbers for WhatsApp
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, phone")
          .in("id", recipientIds)
          .not("phone", "is", null);

        const phoneNumbers =
          (profiles?.map((p) => p.phone).filter(Boolean) as string[]) || [];

        if (phoneNumbers.length === 0) {
          toast.error(
            "No phone numbers found for the selected recipients. Please ensure recipients have phone numbers in their profiles."
          );
          return;
        }

        // Create notification records first
        if (!profiles || profiles.length === 0) {
          toast.error(
            "No valid recipients found for WhatsApp. Please ensure recipients have phone numbers."
          );
          setIsSending(false);
          return;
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
              data: {
                sender_id: profile?.id,
                status: "sent",
                original_channel: "whatsapp",
                sent_at: new Date().toISOString(),
              },
            })
            .in(
              "id",
              insertedNotifications.map((n) => n.id)
            );
        }

        try {
          toast.success(
            `WhatsApp message sent successfully to ${
              phoneNumbers.length
            } recipient${phoneNumbers.length !== 1 ? "s" : ""}`
          );
        } catch (error) {
          const errorMessage =
            error instanceof Error ? error.message : "Unknown error";
          if (
            errorMessage.includes("quota") ||
            errorMessage.includes("limit")
          ) {
            toast.error(
              "You have reached your WhatsApp quota for this month. Please upgrade your plan or contact support."
            );
          } else {
            toast.error(`Failed to send WhatsApp message: ${errorMessage}`);
          }
          throw error;
        }
      } else {
        // Email - create notifications via API
        if (!profile?.tenant_id) {
          throw new Error("User profile not fully loaded");
        }
        const promises = recipientIds.map(async (recipientId) => {
          await backendApi.post('/notifications', {
            user_id: recipientId,
            message: body,
            type: channel,
            title: subject,
            tenant_id: profile.tenant_id,
            data: {
              status: "pending",
            },
          });
        });

        await Promise.all(promises);
        toast.success(`Email sent to ${recipientIds.length} recipients`);
      }

      // Record usage
      await recordUsage("message_send", recipientIds.length);
      setSubject("");
      setBody("");
      setRecipients([]);
      onSent?.();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";

      // User-friendly error messages
      if (message.includes("network") || message.includes("fetch")) {
        toast.error(
          "We couldn't connect to the server. Please check your internet connection and try again."
        );
      } else if (
        message.includes("permission") ||
        message.includes("unauthorized")
      ) {
        toast.error(
          "You don't have permission to send messages. Please contact your administrator."
        );
      } else if (message.includes("quota") || message.includes("limit")) {
        toast.error(
          "You have reached your messaging limit. Please upgrade your plan or contact support."
        );
      } else {
        toast.error(`Failed to send message. ${message}`);
      }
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
            <Select
              value={channel}
              onValueChange={(v) =>
                setChannel(v as "email" | "sms" | "whatsapp")
              }
            >
              <SelectTrigger id="channel">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="email">Email</SelectItem>
                <SelectItem value="sms" disabled={!smsAccess.allowed}>
                  SMS {!smsAccess.allowed && "(Upgrade Required)"}
                </SelectItem>
                <SelectItem value="whatsapp" disabled={!whatsappAccess.allowed}>
                  WhatsApp {!whatsappAccess.allowed && "(Upgrade Required)"}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="recipient-type">Recipients</Label>
            <Select
              value={recipientType}
              onValueChange={(v) =>
                setRecipientType(v as "all" | "class" | "individual")
              }
            >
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
              <Badge
                key={`recipient-${recipient}-${index}`}
                variant="secondary"
              >
                Recipient {index + 1}
                <button
                  className="ml-1"
                  onClick={() =>
                    setRecipients(recipients.filter((_, i) => i !== index))
                  }
                >
                  <CloseIcon className="h-3 w-3" />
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
          <div className="flex items-center justify-between">
            <Label htmlFor="body">Message</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAiSuggest}
              disabled={isGeneratingAI || !subject}
              className="text-xs"
            >
              {isGeneratingAI ? (
                <>
                  <CircularProgress className="mr-1 h-3 w-3 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <AutoAwesomeIcon className="mr-1 h-3 w-3" />
                  Suggest Message
                </>
              )}
            </Button>
          </div>
          
          {/* AI Suggestion Card */}
          {showAiSuggestion && aiSuggestion && (
            <Card className="border-primary/20 bg-primary/5">
              <CardContent className="p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-xs font-medium text-primary">
                    <AutoAwesomeIcon className="h-3 w-3" />
                    AI Suggestion
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleDismissAiSuggestion}
                    className="h-6 w-6 p-0"
                  >
                    <CancelIcon className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {aiSuggestion}
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleUseAiSuggestion}
                    className="text-xs"
                  >
                    <CheckIcon className="mr-1 h-3 w-3" />
                    Use This
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleDismissAiSuggestion}
                    className="text-xs"
                  >
                    Dismiss
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
          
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
              <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <SendIcon className="mr-2 h-4 w-4" />
              Send Message
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
