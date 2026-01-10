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
    <div className="space-y-6">
      <PageHeader title="SMS Messaging Center" description="Send SMS messages to parents and staff" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Single SMS</CardTitle>
            <PersonIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-sm">Send to one recipient</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Bulk SMS</CardTitle>
            <GroupsIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-sm">Send to groups</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
            <SmsIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-sm font-bold text-purple-600">{sendSms.isPending || sendBulk.isPending ? "Sending..." : "Ready"}</div></CardContent>
        </Card>
      </div>

      <Tabs defaultValue="single" className="space-y-4">
        <TabsList><TabsTrigger value="single">Single SMS</TabsTrigger><TabsTrigger value="bulk">Bulk SMS</TabsTrigger></TabsList>

        <TabsContent value="single">
          <Card>
            <CardHeader><CardTitle>Send Single SMS</CardTitle><CardDescription>Send a message to one recipient</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Phone Number</Label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+254..." />
                </div>
                <div className="space-y-2">
                  <Label>Name (Optional)</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Recipient name..." />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Message</Label>
                <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Enter your message..." rows={4} />
              </div>
              <Button onClick={handleSendSingle} disabled={!phone || !message || sendSms.isPending}>
                {sendSms.isPending ? <CircularProgress size={16} className="mr-2" /> : <SendIcon className="mr-2 h-4 w-4" />}
                Send SMS
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bulk">
          <Card>
            <CardHeader><CardTitle>Send Bulk SMS</CardTitle><CardDescription>Send a message to multiple recipients</CardDescription></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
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
              </div>
              <div className="space-y-2">
                <Label>Message</Label>
                <Textarea value={bulkMessage} onChange={(e) => setBulkMessage(e.target.value)} placeholder="Enter your message..." rows={4} />
              </div>
              <Button onClick={handleSendBulk} disabled={!bulkMessage || sendBulk.isPending}>
                {sendBulk.isPending ? <CircularProgress size={16} className="mr-2" /> : <SendIcon className="mr-2 h-4 w-4" />}
                Send Bulk SMS
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
