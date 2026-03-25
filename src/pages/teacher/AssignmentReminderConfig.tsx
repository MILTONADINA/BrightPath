/**
 * Assignment Reminder Config
 * Configure assignment reminder rules
 */

import { useState } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import NotificationsIcon from "@mui/icons-material/Notifications";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import PersonIcon from "@mui/icons-material/Person";
import FamilyRestroomIcon from "@mui/icons-material/FamilyRestroom";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAssignmentReminders, useUpdateReminder, REMINDER_TYPE_LABELS } from "@/hooks/useAssignmentReminders";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface ReminderRule { id: string; reminder_type: string; days_offset: number; send_to_students?: boolean; send_to_parents?: boolean; is_enabled?: boolean; message_template?: string; }

export default function AssignmentReminderConfig() {
  const { t } = useTranslation('pages');
  const [assignmentId, setAssignmentId] = useState("");
  
  const { data: reminders, isLoading, error: remindersError } = useAssignmentReminders(assignmentId);
  const updateReminder = useUpdateReminder();

  const typedReminders = (reminders || []) as ReminderRule[];

  const handleToggle = (rule: ReminderRule, field: "is_enabled" | "send_to_students" | "send_to_parents") => {
    updateReminder.mutate({
      id: rule.id,
      assignmentId,
      [field]: !rule[field],
    });
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Assignment Reminders" description="Configure automatic reminder rules" />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, maxWidth: '28rem' }}>
        <Label>Assignment ID</Label>
        <Input value={assignmentId} onChange={(e) => setAssignmentId(e.target.value)} placeholder="Enter assignment ID to configure reminders..." />
      </Box>

      {assignmentId && isLoading && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>
      )}

      {assignmentId && !isLoading && (
        <>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Rules</CardTitle>
                <NotificationsIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedReminders.length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Active</CardTitle>
                <AccessTimeIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedReminders.filter(r => r.is_enabled).length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>To Students</CardTitle>
                <PersonIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedReminders.filter(r => r.send_to_students).length}</Box></CardContent>
            </Card>
            <Card>
              <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>To Parents</CardTitle>
                <FamilyRestroomIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
              </CardHeader>
              <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'orange.600' }}>{typedReminders.filter(r => r.send_to_parents).length}</Box></CardContent>
            </Card>
          </Box>

          <Card>
            <CardHeader><CardTitle>Reminder Rules</CardTitle><CardDescription>{typedReminders.length} configured rules</CardDescription></CardHeader>
            <CardContent>
              {typedReminders.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Type</TableHead><TableHead sx={{ textAlign: 'center' }}>Days</TableHead><TableHead sx={{ textAlign: 'center' }}>Enabled</TableHead><TableHead sx={{ textAlign: 'center' }}>Students</TableHead><TableHead sx={{ textAlign: 'center' }}>Parents</TableHead><TableHead>Message Template</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedReminders.map((rule) => (
                      <TableRow key={rule.id}>
                        <TableCell><Badge variant="outline">{(REMINDER_TYPE_LABELS as Record<string, string>)[rule.reminder_type] || rule.reminder_type}</Badge></TableCell>
                        <TableCell sx={{ textAlign: 'center', fontFamily: 'monospace' }}>{rule.days_offset}</TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Switch checked={rule.is_enabled} onCheckedChange={() => handleToggle(rule, "is_enabled")} /></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Switch checked={rule.send_to_students} onCheckedChange={() => handleToggle(rule, "send_to_students")} /></TableCell>
                        <TableCell sx={{ textAlign: 'center' }}><Switch checked={rule.send_to_parents} onCheckedChange={() => handleToggle(rule, "send_to_parents")} /></TableCell>
                        <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary', maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{rule.message_template || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><NotificationsIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No reminder rules configured</p></Box>)}
            </CardContent>
          </Card>
        </>
      )}

      {!assignmentId && (
        <Card>
          <CardContent sx={{ py: 6, textAlign: 'center' }}>
            <NotificationsIcon sx={{ height: 64, width: 64, mx: 'auto', mb: 2, color: 'text.secondary', opacity: 0.3 }} />
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>Enter Assignment ID</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Enter an assignment ID above to configure its reminders.</Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
