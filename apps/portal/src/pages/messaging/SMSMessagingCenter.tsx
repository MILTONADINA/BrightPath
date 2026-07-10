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
import { useSMS } from "@/hooks/useSMS";
import { useAuth } from "@/contexts/AuthContext";
import { useClasses } from "@/hooks/useClasses";
import { useGradeLevels } from "@/hooks/useGradeLevels";

type RecipientGroup = 'all_parents' | 'class' | 'grade_level' | 'custom';

import Box from "@mui/material/Box";
export default function SMSMessagingCenter() {
  const { profile } = useAuth();
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [bulkMessage, setBulkMessage] = useState("");
  const [recipientType, setRecipientType] = useState<RecipientGroup>("all_parents");
  // Concrete class / grade-level the broadcast resolves recipients from (only
  // meaningful when recipientType is 'class' / 'grade_level').
  const [groupId, setGroupId] = useState("");
  // Comma / newline separated phone list for an ad-hoc 'custom' broadcast.
  const [customRecipients, setCustomRecipients] = useState("");

  // Single source of truth: one useSMS instance so the pending flags below
  // reflect the actual mutation invoked (a custom-list bulk send routes through
  // sendSMS, so its isLoading — not isBulkLoading — must gate the bulk button).
  const { sendSMS, isLoading, sendBulk, isBulkLoading } = useSMS();
  const { classes } = useClasses();
  const { gradeLevels } = useGradeLevels();

  const handleSendSingle = () => {
    if (phone && message && profile?.tenant_id) {
      sendSMS({ tenant_id: profile.tenant_id, to: phone, message });
    }
  };

  // A class / grade-level broadcast needs a concrete id (the backend resolves
  // recipients per id); 'custom' needs at least one phone number; 'all_parents'
  // is always ready. Without this the form would dispatch to zero recipients.
  const customPhones = customRecipients
    .split(/[\n,]+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const needsGroupId = recipientType === "class" || recipientType === "grade_level";
  const bulkReady =
    !!bulkMessage &&
    (recipientType === "all_parents" ||
      (needsGroupId && !!groupId) ||
      (recipientType === "custom" && customPhones.length > 0));

  const handleSendBulk = () => {
    if (!bulkReady) return;
    // 'custom' is not a server-resolved group (the bulk endpoint has no lookup
    // for it), so dispatch the explicit phone list through the single-send path
    // which accepts an array of recipients.
    if (recipientType === "custom") {
      if (profile?.tenant_id) {
        sendSMS(
          { tenant_id: profile.tenant_id, to: customPhones, message: bulkMessage },
          { onSuccess: () => { setBulkMessage(""); setCustomRecipients(""); } },
        );
      }
      return;
    }
    sendBulk(
      {
        recipientType,
        message: bulkMessage,
        ...(needsGroupId ? { filterIds: [groupId] } : {}),
      },
      // Clear the composed message so a repeat click can't re-broadcast the
      // same batch after a successful send.
      { onSuccess: () => setBulkMessage("") },
    );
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
          <CardContent><Box sx={{ fontSize: '0.875rem', fontWeight: 700, color: 'purple.600' }}>{isLoading || isBulkLoading ? "Sending..." : "Ready"}</Box></CardContent>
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
              <Button onClick={handleSendSingle} disabled={!phone || !message || isLoading}>
                {isLoading ? <CircularProgress size={16} sx={{ mr: 1 }} /> : <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />}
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
                <Select value={recipientType} onValueChange={(v) => { setRecipientType(v as RecipientGroup); setGroupId(""); }}>
                  <SelectTrigger><SelectValue placeholder="Select group..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all_parents">All Parents</SelectItem>
                    <SelectItem value="class">By Class</SelectItem>
                    <SelectItem value="grade_level">By Grade Level</SelectItem>
                    <SelectItem value="custom">Custom List</SelectItem>
                  </SelectContent>
                </Select>
              </Box>
              {recipientType === "class" && (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Class</Label>
                  <Select value={groupId} onValueChange={setGroupId}>
                    <SelectTrigger><SelectValue placeholder="Select a class..." /></SelectTrigger>
                    <SelectContent>
                      {classes.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Box>
              )}
              {recipientType === "grade_level" && (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Grade Level</Label>
                  <Select value={groupId} onValueChange={setGroupId}>
                    <SelectTrigger><SelectValue placeholder="Select a grade level..." /></SelectTrigger>
                    <SelectContent>
                      {gradeLevels.map((g) => (
                        <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Box>
              )}
              {recipientType === "custom" && (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Label>Recipient Phone Numbers</Label>
                  <Textarea value={customRecipients} onChange={(e) => setCustomRecipients(e.target.value)} placeholder="+254700111222, +254700333444..." rows={2} />
                </Box>
              )}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label>Message</Label>
                <Textarea value={bulkMessage} onChange={(e) => setBulkMessage(e.target.value)} placeholder="Enter your message..." rows={4} />
              </Box>
              <Button onClick={handleSendBulk} disabled={!bulkReady || isLoading || isBulkLoading}>
                {isLoading || isBulkLoading ? <CircularProgress size={16} sx={{ mr: 1 }} /> : <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />}
                Send Bulk SMS
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </Box>
  );
}
