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
import Box from "@mui/material/Box";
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="SMS Broadcast" description="Send bulk SMS messages" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Characters</CardTitle>
            <SmsIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{characterCount}/160</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>SMS Parts</CardTitle>
            <SmsIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{smsCount}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Recipients</CardTitle>
            <GroupIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{recipientType === "all_parents" ? "All" : "Filtered"}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Compose Message</CardTitle><CardDescription>Create and send bulk SMS</CardDescription></CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Recipient Group</Label>
            <Select value={recipientType} onValueChange={(v) => setRecipientType(v as typeof recipientType)}>
              <SelectTrigger sx={{ width: '250px' }}><SelectValue placeholder="Select recipients" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all_parents">All Parents</SelectItem>
                <SelectItem value="class">By Class</SelectItem>
                <SelectItem value="grade_level">By Grade Level</SelectItem>
                <SelectItem value="custom">Custom List</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Message</Label>
            <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Type your message here... (160 chars = 1 SMS)" rows={5} maxLength={320} />
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{characterCount} characters • {smsCount} SMS part(s)</Box>
          </Box>

          <Button onClick={handleSend} disabled={!message.trim() || sendBulkSms.isPending} sx={{ width: '100%' }}>
            {sendBulkSms.isPending ? (<><CircularProgress sx={{ height: 16, width: 16, mr: 1 }} />Sending...</>) : (<><SendIcon sx={{ height: 16, width: 16, mr: 1 }} />Send SMS</>)}
          </Button>

          {sentCount && (
            <Box sx={{ p: 2, bgcolor: 'green.50', border: 1, borderColor: 'green.200', borderRadius: '8px' }}>
              <Box component="p" sx={{ color: 'success.main', fontWeight: 500 }}>✓ SMS broadcast complete</Box>
              <Box component="p" sx={{ color: 'success.main', fontSize: '0.875rem' }}>Sent: {sentCount.sent} • Failed: {sentCount.failed}</Box>
            </Box>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>SMS Guidelines</CardTitle></CardHeader>
        <CardContent className="prose" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
          <Box component="ul" sx={{ listStyleType: 'disc', listStylePosition: 'inside', display: 'flex', flexDirection: 'column', gap: 0.5 }}>
            <li>Keep messages short and clear (under 160 characters when possible)</li>
            <li>Avoid special characters that may increase message length</li>
            <li>Include a clear subject or purpose at the start</li>
            <li>For urgent messages, use "URGENT:" prefix</li>
            <li>Messages are charged per 160 characters</li>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
