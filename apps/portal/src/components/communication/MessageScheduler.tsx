import { useState } from "react";
import Box from "@mui/material/Box";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import SendIcon from "@mui/icons-material/Send";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { useToast } from "@/hooks/useToast";
import { format } from "date-fns";
import { WHATSAPP_CAPABILITY } from "@/lib/communication-channel-capabilities";

type MessageChannel = "email" | "sms" | "whatsapp";

export function MessageScheduler() {
  const { toast } = useToast();
  const [date, setDate] = useState<Date>();
  const [time, setTime] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [recipients, setRecipients] = useState("");
  const [channel, setChannel] = useState<MessageChannel>("email");

  const handleSchedule = () => {
    if (!date || !time || !subject || !message || !recipients) {
      toast({
        title: "Missing information",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Message scheduled",
      description: `Your message will be sent on ${format(date, "PPP")} at ${time}`,
    });

    // Reset form
    setDate(undefined);
    setTime("");
    setSubject("");
    setMessage("");
    setRecipients("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AccessTimeIcon sx={{ height: 20, width: 20 }} />
          Schedule Message
        </CardTitle>
        <CardDescription>
          Schedule messages to be sent at a specific date and time
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="channel">Channel</Label>
            <Select value={channel} onValueChange={(v) => setChannel(v as MessageChannel)}>
              <SelectTrigger id="channel">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="email">Email</SelectItem>
                <SelectItem value="sms">SMS</SelectItem>
                <SelectItem value="whatsapp" disabled={!WHATSAPP_CAPABILITY.available}>
                  WhatsApp (Unavailable)
                </SelectItem>
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="recipients">Recipients</Label>
            <Select value={recipients} onValueChange={setRecipients}>
              <SelectTrigger id="recipients">
                <SelectValue placeholder="Select recipients" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all_parents">All Parents</SelectItem>
                <SelectItem value="all_students">All Students</SelectItem>
                <SelectItem value="form_1">Form 1 Parents</SelectItem>
                <SelectItem value="form_2">Form 2 Parents</SelectItem>
                <SelectItem value="custom">Custom List</SelectItem>
              </SelectContent>
            </Select>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="subject">Subject</Label>
          <Input
            id="subject"
            placeholder="Message subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Label htmlFor="message">Message</Label>
          <Textarea
            id="message"
            placeholder="Type your message here..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={5}
          />
        </Box>

        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Schedule Date</Label>
            <Calendar
              mode="single"
              selected={date}
              onSelect={setDate}
              sx={{ borderRadius: 1, border: 1, borderColor: 'divider' }}
              disabled={(date) => date < new Date()}
            />
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="time">Schedule Time</Label>
            <Input
              id="time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
            {date && time && (
              <Box sx={{ p: 1.5, bgcolor: 'action.hover', borderRadius: 2 }}>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Scheduled for:</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {format(date, "PPP")} at {time}
                </Box>
              </Box>
            )}
          </Box>
        </Box>

        <Button onClick={handleSchedule} sx={{ width: '100%' }} size="lg">
          <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Schedule Message
        </Button>
      </CardContent>
    </Card>
  );
}
