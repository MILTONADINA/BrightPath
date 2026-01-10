/**
 * SMS Messaging Page
 * Send SMS messages to recipients
 */

import SmsIcon from "@mui/icons-material/Sms";
import { ErrorState } from "@/components/shared/ErrorState";
import SendIcon from "@mui/icons-material/Send";
import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSMS } from "@/hooks/useSMS";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "react-i18next";

export default function SMSMessagingPage() {
  const { t } = useTranslation('pages');
  const { sendSMS, isLoading, error } = useSMS();
  const { profile, error: authError } = useAuth();
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(0);

  const handleSend = () => {
    if (!phone || !message || !profile?.tenant_id) return;
    sendSMS({ tenant_id: profile.tenant_id, to: phone, message }, {
      onSuccess: () => { setSent(s => s + 1); setPhone(""); setMessage(""); }
    });
  };

  const charCount = message.length;
  const smsCount = Math.ceil(charCount / 160) || 1;

  return (
    <div className="space-y-6">
      <PageHeader title="SMS Messaging" description="Send SMS messages" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Character Count</CardTitle>
            <SmsIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{charCount}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">SMS Segments</CardTitle>
            <SmsIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{smsCount}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Sent This Session</CardTitle>
            <SendIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{sent}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Compose SMS</CardTitle><CardDescription>Send SMS to a phone number</CardDescription></CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Phone Number</Label>
            <Input type="tel" placeholder="+1234567890" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Message ({charCount}/160 per segment)</Label>
            <Textarea placeholder="Type your message..." value={message} onChange={(e) => setMessage(e.target.value)} rows={4} />
          </div>
          <Button onClick={handleSend} disabled={isLoading || !phone || !message}>
            {isLoading ? <CircularProgress className="h-4 w-4 mr-2" /> : <SendIcon className="h-4 w-4 mr-2" />}
            Send SMS
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
