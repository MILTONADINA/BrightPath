import { useState } from "react";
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
import { toast } from "sonner";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";
import { AiSuggestionButton, AiSuggestionCard } from "./AiSuggestionPanel";
import { useMessageSend } from "./useMessageSend";

interface MessageComposerProps {
  onSent?: () => void;
}

export function MessageComposer({ onSent }: MessageComposerProps) {
  const { sendMessage, smsAccess, whatsappAccess } = useMessageSend();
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

  const handleSend = async () => {
    setIsSending(true);
    try {
      const success = await sendMessage({ subject, body, channel, recipientType, recipients });
      if (success) {
        setSubject("");
        setBody("");
        setRecipients([]);
        onSent?.();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";

      if (message.includes("network") || message.includes("fetch")) {
        toast.error("We couldn't connect to the server. Please check your internet connection and try again.");
      } else if (message.includes("permission") || message.includes("unauthorized")) {
        toast.error("You don't have permission to send messages. Please contact your administrator.");
      } else if (message.includes("quota") || message.includes("limit")) {
        toast.error("You have reached your messaging limit. Please upgrade your plan or contact support.");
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
              onValueChange={(v) => setChannel(v as "email" | "sms" | "whatsapp")}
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
              onValueChange={(v) => setRecipientType(v as "all" | "class" | "individual")}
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
              <Badge key={`recipient-${recipient}-${index}`} variant="secondary">
                Recipient {index + 1}
                <button
                  sx={{ ml: 0.5 }}
                  onClick={() => setRecipients(recipients.filter((_, i) => i !== index))}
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
            <AiSuggestionButton
              isGeneratingAI={isGeneratingAI}
              subject={subject}
              onSuggest={handleAiSuggest}
            />
          </Box>

          <AiSuggestionCard
            aiSuggestion={aiSuggestion}
            showAiSuggestion={showAiSuggestion}
            onUseSuggestion={handleUseAiSuggestion}
            onDismiss={handleDismissAiSuggestion}
          />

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
