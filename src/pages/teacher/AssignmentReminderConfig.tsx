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
    <div className="space-y-6">
      <PageHeader title="Assignment Reminders" description="Configure automatic reminder rules" />

      <div className="space-y-2 max-w-md">
        <Label>Assignment ID</Label>
        <Input value={assignmentId} onChange={(e) => setAssignmentId(e.target.value)} placeholder="Enter assignment ID to configure reminders..." />
      </div>

      {assignmentId && isLoading && (
        <div className="flex items-center justify-center min-h-[200px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>
      )}

      {assignmentId && !isLoading && (
        <>
          <div className="grid gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Rules</CardTitle>
                <NotificationsIcon className="h-4 w-4 text-blue-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold">{typedReminders.length}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active</CardTitle>
                <AccessTimeIcon className="h-4 w-4 text-green-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-green-600">{typedReminders.filter(r => r.is_enabled).length}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">To Students</CardTitle>
                <PersonIcon className="h-4 w-4 text-purple-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-purple-600">{typedReminders.filter(r => r.send_to_students).length}</div></CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">To Parents</CardTitle>
                <FamilyRestroomIcon className="h-4 w-4 text-orange-500" />
              </CardHeader>
              <CardContent><div className="text-2xl font-bold text-orange-600">{typedReminders.filter(r => r.send_to_parents).length}</div></CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader><CardTitle>Reminder Rules</CardTitle><CardDescription>{typedReminders.length} configured rules</CardDescription></CardHeader>
            <CardContent>
              {typedReminders.length > 0 ? (
                <Table>
                  <TableHeader><TableRow><TableHead>Type</TableHead><TableHead className="text-center">Days</TableHead><TableHead className="text-center">Enabled</TableHead><TableHead className="text-center">Students</TableHead><TableHead className="text-center">Parents</TableHead><TableHead>Message Template</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {typedReminders.map((rule) => (
                      <TableRow key={rule.id}>
                        <TableCell><Badge variant="outline">{(REMINDER_TYPE_LABELS as Record<string, string>)[rule.reminder_type] || rule.reminder_type}</Badge></TableCell>
                        <TableCell className="text-center font-mono">{rule.days_offset}</TableCell>
                        <TableCell className="text-center"><Switch checked={rule.is_enabled} onCheckedChange={() => handleToggle(rule, "is_enabled")} /></TableCell>
                        <TableCell className="text-center"><Switch checked={rule.send_to_students} onCheckedChange={() => handleToggle(rule, "send_to_students")} /></TableCell>
                        <TableCell className="text-center"><Switch checked={rule.send_to_parents} onCheckedChange={() => handleToggle(rule, "send_to_parents")} /></TableCell>
                        <TableCell className="text-sm text-muted-foreground max-w-xs truncate">{rule.message_template || "-"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (<div className="text-center py-12 text-muted-foreground"><NotificationsIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No reminder rules configured</p></div>)}
            </CardContent>
          </Card>
        </>
      )}

      {!assignmentId && (
        <Card>
          <CardContent className="py-12 text-center">
            <NotificationsIcon className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-30" />
            <h3 className="text-lg font-semibold mb-2">Enter Assignment ID</h3>
            <p className="text-muted-foreground">Enter an assignment ID above to configure its reminders.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
