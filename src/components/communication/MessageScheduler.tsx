import { useState } from "react";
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
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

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
        <CardTitle className="flex items-center gap-2">
          <AccessTimeIcon className="h-5 w-5" />
          Schedule Message
        </CardTitle>
        <CardDescription>
          Schedule messages to be sent at a specific date and time
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="channel">Channel</Label>
            <Select value={channel} onValueChange={(v) => setChannel(v as MessageChannel)}>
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
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="subject">Subject</Label>
          <Input
            id="subject"
            placeholder="Message subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="message">Message</Label>
          <Textarea
            id="message"
            placeholder="Type your message here..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={5}
          />
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Schedule Date</Label>
            <Calendar
              mode="single"
              selected={date}
              onSelect={setDate}
              className="rounded-md border"
              disabled={(date) => date < new Date()}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="time">Schedule Time</Label>
            <Input
              id="time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
            {date && time && (
              <div className="p-3 bg-muted rounded-lg">
                <p className="text-sm font-medium">Scheduled for:</p>
                <p className="text-sm text-muted-foreground">
                  {format(date, "PPP")} at {time}
                </p>
              </div>
            )}
          </div>
        </div>

        <Button onClick={handleSchedule} className="w-full" size="lg">
          <SendIcon className="mr-2 h-4 w-4" />
          Schedule Message
        </Button>
      </CardContent>
    </Card>
  );
}