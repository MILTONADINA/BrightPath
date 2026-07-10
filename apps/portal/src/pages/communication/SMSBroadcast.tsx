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
import { Checkbox } from "@/components/ui/checkbox";
import { useQuery } from "@tanstack/react-query";
import { useSendBulkSms } from "@/hooks/useSMS";
import { fetchClassSections } from "@/lib/api/classes";
import { useGradeLevels } from "@/hooks/useGradeLevels";

import Box from "@mui/material/Box";

// 'custom' is intentionally omitted: the backend bulk path
// (SmsService.sendBulkSms) has no recipient resolution for it (its case is a
// no-op), so exposing it would dispatch to zero recipients. Class / grade_level
// resolve recipients server-side from the selected UUIDs (filterIds).
type RecipientType = "all_parents" | "class" | "grade_level";

export default function SMSBroadcast() {

  const [recipientType, setRecipientType] = useState<RecipientType>("all_parents");
  const [filterIds, setFilterIds] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [sentCount, setSentCount] = useState<{ sent: number; failed: number } | null>(null);

  const { sendBulk, isBulkLoading } = useSendBulkSms();
  // "By Class" resolves recipients server-side from class_sections
  // (SmsRecipientsService.getClassParentPhones filters student_enrollments by
  // class_section_id), so the picker MUST carry class_section ids — NOT
  // classes.id, which would match nothing and reach zero recipients. GET
  // /classes/sections returns the tenant's { id, name } sections.
  const { data: classSections = [] } = useQuery({
    queryKey: ["class-sections"],
    queryFn: () => fetchClassSections(),
  });
  const { gradeLevels } = useGradeLevels();

  // Scoped groups MUST carry target ids — without them the backend resolves an
  // empty recipient set and the broadcast silently reaches nobody.
  const needsTargets = recipientType === "class" || recipientType === "grade_level";
  const targetOptions = recipientType === "class" ? classSections : gradeLevels;
  const missingTargets = needsTargets && filterIds.length === 0;

  const onRecipientTypeChange = (value: RecipientType) => {
    setRecipientType(value);
    setFilterIds([]);
  };

  const toggleTarget = (id: string, checked: boolean) => {
    setFilterIds((prev) => (checked ? [...prev, id] : prev.filter((x) => x !== id)));
  };

  const handleSend = () => {
    if (!message.trim() || missingTargets) return;

    sendBulk(
      { recipientType, message, ...(needsTargets ? { filterIds } : {}) },
      {
        onSuccess: (data) => {
          setSentCount(data);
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
            <Select value={recipientType} onValueChange={(v) => onRecipientTypeChange(v as RecipientType)}>
              <SelectTrigger sx={{ width: '250px' }}><SelectValue placeholder="Select recipients" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all_parents">All Parents</SelectItem>
                <SelectItem value="class">By Class</SelectItem>
                <SelectItem value="grade_level">By Grade Level</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          {needsTargets && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>{recipientType === 'class' ? 'Select Classes' : 'Select Grade Levels'}</Label>
              {targetOptions.length === 0 ? (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  No {recipientType === 'class' ? 'classes' : 'grade levels'} available.
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', maxHeight: 200, overflowY: 'auto', border: 1, borderColor: 'divider', borderRadius: '8px', p: 1 }}>
                  {targetOptions.map((opt) => (
                    <Checkbox
                      key={opt.id}
                      checked={filterIds.includes(opt.id)}
                      onCheckedChange={(checked) => toggleTarget(opt.id, checked)}
                      label={opt.name}
                    />
                  ))}
                </Box>
              )}
              {missingTargets && (
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'error.main' }}>
                  Select at least one {recipientType === 'class' ? 'class' : 'grade level'} before sending.
                </Box>
              )}
            </Box>
          )}

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Message</Label>
            <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Type your message here... (160 chars = 1 SMS)" rows={5} maxLength={320} />
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{characterCount} characters • {smsCount} SMS part(s)</Box>
          </Box>

          <Button onClick={handleSend} disabled={!message.trim() || isBulkLoading || missingTargets} sx={{ width: '100%' }}>
            {isBulkLoading ? (<><CircularProgress sx={{ height: 16, width: 16, mr: 1 }} />Sending...</>) : (<><SendIcon sx={{ height: 16, width: 16, mr: 1 }} />Send SMS</>)}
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
