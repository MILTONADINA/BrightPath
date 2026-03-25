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
import Box from "@mui/material/Box";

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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="SMS Messaging" description="Send SMS messages" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Character Count</CardTitle>
            <SmsIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{charCount}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>SMS Segments</CardTitle>
            <SmsIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{smsCount}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Sent This Session</CardTitle>
            <SendIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{sent}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Compose SMS</CardTitle><CardDescription>Send SMS to a phone number</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Phone Number</Label>
            <Input type="tel" placeholder="+1234567890" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Box>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Message ({charCount}/160 per segment)</Label>
            <Textarea placeholder="Type your message..." value={message} onChange={(e) => setMessage(e.target.value)} rows={4} />
          </Box>
          <Button onClick={handleSend} disabled={isLoading || !phone || !message}>
            {isLoading ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : <SendIcon sx={{ height: 16, width: 16, mr: 1 }} />}
            Send SMS
          </Button>
        </CardContent>
      </Card>
    </Box>
  );
}
