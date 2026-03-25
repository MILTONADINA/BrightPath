/**
 * SMS Messaging Center
 * Send SMS messages to parents and staff
 */

import { useState } from "react";
import SmsIcon from "@mui/icons-material/Sms";
import SendIcon from "@mui/icons-material/Send";
import GroupsIcon from "@mui/icons-material/Groups";
import PersonIcon from "@mui/icons-material/Person";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSendSms, useSendBulkSms } from "@/hooks/useSMS";

import { ErrorState } from "@/components/shared/ErrorState";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";
export default function SMSMessagingCenter() {
  const { t } = useTranslation('pages');
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [bulkMessage, setBulkMessage] = useState("");
  const [recipientType, setRecipientType] = useState<string>("all_parents");

  const sendSms = useSendSms();
  const sendBulk = useSendBulkSms();

  const handleSendSingle = () => {
    if (phone && message) {
      sendSms.mutate({ recipients: [{ phone, name }], message });
    }
  };

  const handleSendBulk = () => {
    if (bulkMessage && recipientType) {
      sendBulk.mutate({ recipientType: recipientType as 'all_parents' | 'class' | 'grade_level' | 'custom', message: bulkMessage });
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="SMS Messaging Center" description="Send SMS messages to parents and staff" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Single SMS</CardTitle>
            <PersonIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '0.875rem' }}>Send to one recipient</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Bulk SMS</CardTitle>
            <GroupsIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '0.875rem' }}>Send to groups</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Status</CardTitle>
            <SmsIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '0.875rem', fontWeight: 700, color: 'purple.600' }}>{sendSms.isPending || sendBulk.isPending ? "Sending..." : "Ready"}</Box></CardContent>
        </Card>
      </Box>

      <Tabs defaultValue="single" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <TabsList><TabsTrigger value="single">Single SMS</TabsTrigger><TabsTrigger value="bulk">Bulk SMS</TabsTrigger></TabsList>

        <TabsContent value="single">
          <Card>
            <CardHeader><CardTitle>Send Single SMS</CardTitle><CardDescription>Send a message to one recipient</CardDescription></CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Phone Number</Label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+254..." />
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Name (Optional)</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Recipient name..." />
                </Box>
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Message</Label>
                <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Enter your message..." rows={4} />
              </Box>
              <Button onClick={handleSendSingle} disabled={!phone || !message || sendSms.isPending}>
                {sendSms.isPending ? <CircularProgress size={16} sx={{ mr: 1 }} /> : <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />}
                Send SMS
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bulk">
          <Card>
            <CardHeader><CardTitle>Send Bulk SMS</CardTitle><CardDescription>Send a message to multiple recipients</CardDescription></CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Recipient Group</Label>
                <Select value={recipientType} onValueChange={setRecipientType}>
                  <SelectTrigger><SelectValue placeholder="Select group..." /></SelectTrigger>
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
                <Textarea value={bulkMessage} onChange={(e) => setBulkMessage(e.target.value)} placeholder="Enter your message..." rows={4} />
              </Box>
              <Button onClick={handleSendBulk} disabled={!bulkMessage || sendBulk.isPending}>
                {sendBulk.isPending ? <CircularProgress size={16} sx={{ mr: 1 }} /> : <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />}
                Send Bulk SMS
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
