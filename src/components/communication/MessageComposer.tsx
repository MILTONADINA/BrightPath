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
import {
  fetchClassEnrollmentIds,
  fetchProfilePhoneNumbers,
  createBulkNotificationRecords,
  updateNotificationStatuses,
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
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";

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
      prodConsole.error('AI suggestion error:', error);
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
        try {
          const response = await backendApi.get("/users/profiles");
          recipientIds = response.data?.map((p: { id: string }) => p.id) || [];
        } catch (error) {
          prodConsole.error('Failed to fetch all profiles:', error);
          recipientIds = [];
        }
      } else if (recipientType === "class" && recipients.length > 0) {
        recipientIds = await fetchClassEnrollmentIds(recipients[0]);
      } else {
        recipientIds = recipients;
      }

      // Send messages based on channel
      if (channel === "sms") {
        // Get phone numbers for SMS via API
        const profiles = await fetchProfilePhoneNumbers(recipientIds);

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
        // Get phone numbers for WhatsApp via API
        const profiles = await fetchProfilePhoneNumbers(recipientIds);

        const phoneNumbers =
          (profiles?.map((p) => p.phone).filter(Boolean) as string[]) || [];

        if (phoneNumbers.length === 0) {
          toast.error(
            "No phone numbers found for the selected recipients. Please ensure recipients have phone numbers in their profiles."
          );
          return;
        }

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

        const insertedNotifications = await createBulkNotificationRecords(notifications);

        // Send WhatsApp messages
        const result = await sendWhatsAppAsync({
          tenant_id: profile?.tenant_id || "",
          to: phoneNumbers,
          message: body,
          notification_id: insertedNotifications?.[0]?.id,
        });

        if (result?.success && insertedNotifications) {
          await updateNotificationStatuses(
            insertedNotifications.map((n) => n.id),
            {
              sender_id: profile?.id,
              status: "sent",
              original_channel: "whatsapp",
              sent_at: new Date().toISOString(),
            }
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
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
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
          </Box>
        </Box>

        {recipients.length > 0 && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {recipients.map((recipient, index) => (
              <Badge
                key={`recipient-${recipient}-${index}`}
                variant="secondary"
              >
                Recipient {index + 1}
                <button
                  sx={{ ml: 0.5 }}
                  onClick={() =>
                    setRecipients(recipients.filter((_, i) => i !== index))
                  }
                >
                  <CloseIcon sx={{ height: 12, width: 12 }} />
                </button>
              </Badge>
            ))}
          </Box>
        )}

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="subject">Subject</Label>
          <Input
            id="subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Enter subject"
          />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Label htmlFor="body">Message</Label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAiSuggest}
              disabled={isGeneratingAI || !subject}
              sx={{ fontSize: '0.75rem' }}
            >
              {isGeneratingAI ? (
                <>
                  <CircularProgress sx={{ mr: 0.5, height: 12, width: 12, animation: 'spin 1s linear infinite' }} />
                  Generating...
                </>
              ) : (
                <>
                  <AutoAwesomeIcon sx={{ mr: 0.5, height: 12, width: 12 }} />
                  Suggest Message
                </>
              )}
            </Button>
          </Box>
          
          {/* AI Suggestion Card */}
          {showAiSuggestion && aiSuggestion && (
            <Card sx={{ borderColor: 'primary.light', bgcolor: 'action.hover' }}>
              <CardContent sx={{ p: 1.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.75rem', fontWeight: 500, color: 'primary.main' }}>
                    <AutoAwesomeIcon sx={{ height: 12, width: 12 }} />
                    AI Suggestion
                  </Box>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleDismissAiSuggestion}
                    sx={{ height: 24, width: 24, p: 0 }}
                  >
                    <CancelIcon sx={{ height: 16, width: 16 }} />
                  </Button>
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', whiteSpace: 'pre-wrap' }}>
                  {aiSuggestion}
                </Box>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleUseAiSuggestion}
                    sx={{ fontSize: '0.75rem' }}
                  >
                    <CheckIcon sx={{ mr: 0.5, height: 12, width: 12 }} />
                    Use This
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleDismissAiSuggestion}
                    sx={{ fontSize: '0.75rem' }}
                  >
                    Dismiss
                  </Button>
                </Box>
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
        </Box>

        <Button
          onClick={handleSend}
          disabled={isSending || !subject || !body}
          sx={{ width: '100%' }}
        >
          {isSending ? (
            <>
              <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
              Sending...
            </>
          ) : (
            <>
              <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Send Message
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
