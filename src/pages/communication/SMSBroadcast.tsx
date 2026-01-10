/**
 * SMS Broadcast
 * Send SMS messages to parents and staff
 */

import { useState } from "react";
import SmsIcon from "@mui/icons-material/Sms";
import SendIcon from "@mui/icons-material/Send";
import GroupIcon from "@mui/icons-material/Group";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSendBulkSms } from "@/hooks/useSMS";

import { ErrorState } from "@/components/shared/ErrorState";
import { useTranslation } from "react-i18next";
export default function SMSBroadcast() {
  const { t } = useTranslation('pages');
  const [recipientType, setRecipientType] = useState<"all_parents" | "class" | "grade_level" | "custom">("all_parents");
  const [message, setMessage] = useState("");
  const [sentCount, setSentCount] = useState<{ sent: number; failed: number } | null>(null);

  const sendBulkSms = useSendBulkSms();

  const handleSend = () => {
    if (!message.trim()) return;

    sendBulkSms.mutate(
      { recipientType, message },
      {
        onSuccess: (data: unknown) => {
          const typedData = data as { sent: number; failed: number };
          setSentCount(typedData);
          setMessage("");
        },
      }
    );
  };

  const characterCount = message.length;
  const smsCount = Math.ceil(characterCount / 160) || 1;

  return (
    <div className="space-y-6">
      <PageHeader title="SMS Broadcast" description="Send bulk SMS messages" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Characters</CardTitle>
            <SmsIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{characterCount}/160</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">SMS Parts</CardTitle>
            <SmsIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{smsCount}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Recipients</CardTitle>
            <GroupIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{recipientType === "all_parents" ? "All" : "Filtered"}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Compose Message</CardTitle><CardDescription>Create and send bulk SMS</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Recipient Group</Label>
            <Select value={recipientType} onValueChange={(v) => setRecipientType(v as typeof recipientType)}>
              <SelectTrigger className="w-[250px]"><SelectValue placeholder="Select recipients" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all_parents">All Parents</SelectItem>
                <SelectItem value="class">By Class</SelectItem>
                <SelectItem value="grade_level">By Grade Level</SelectItem>
                <SelectItem value="custom">Custom List</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Message</Label>
            <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Type your message here... (160 chars = 1 SMS)" rows={5} maxLength={320} />
            <p className="text-sm text-muted-foreground">{characterCount} characters • {smsCount} SMS part(s)</p>
          </div>

          <Button onClick={handleSend} disabled={!message.trim() || sendBulkSms.isPending} className="w-full">
            {sendBulkSms.isPending ? (<><CircularProgress className="h-4 w-4 mr-2" />Sending...</>) : (<><SendIcon className="h-4 w-4 mr-2" />Send SMS</>)}
          </Button>

          {sentCount && (
            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-green-800 font-medium">✓ SMS broadcast complete</p>
              <p className="text-green-700 text-sm">Sent: {sentCount.sent} • Failed: {sentCount.failed}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>SMS Guidelines</CardTitle></CardHeader>
        <CardContent className="prose text-sm text-muted-foreground">
          <ul className="list-disc list-inside space-y-1">
            <li>Keep messages short and clear (under 160 characters when possible)</li>
            <li>Avoid special characters that may increase message length</li>
            <li>Include a clear subject or purpose at the start</li>
            <li>For urgent messages, use "URGENT:" prefix</li>
            <li>Messages are charged per 160 characters</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
