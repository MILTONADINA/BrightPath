/**
 * Attachment Logbooks
 * Weekly logbook entries for industry attachments
 */

import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import PendingIcon from "@mui/icons-material/Pending";
import CircularProgress from "@mui/material/CircularProgress";
import { IconButton, Tooltip } from "@mui/material";
import { PageHeader } from "@/components/shared/PageHeader";
import { ErrorState } from "@/components/shared/ErrorState";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLogbookEntries } from "@/hooks/useTvet";
import { formatDbDate } from "@/lib/db-calendar-date";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { backendApi } from "@/lib/api/backendApi";
import Box from "@mui/material/Box";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantToday } from "@/lib/date/tenant-day";

interface LogbookEntry {
  id: string;
  attachment_id: string;
  entry_date: string;
  activities_description: string;
  skills_learned?: string;
  hours_worked?: number;
  // No supervisor_approved column — approval comes via these sign-off fields.
  supervisor_comments?: string;
  supervisor_signature_url?: string;
}

// approveLogbookEntry writes supervisor_comments "Approved by <id>"; a signature
// url is also a sign-off. Gate on the prefix so a plain comment isn't approved.
const isEntryApproved = (entry: LogbookEntry): boolean =>
  entry.supervisor_comments?.startsWith("Approved by") === true ||
  !!entry.supervisor_signature_url;

const emptyLogbookForm = (entryDate = "") => ({
  entry_date: entryDate, activities_description: "", learnings: "", hours_worked: 8,
});

export default function AttachmentLogbooks() {
  const { t } = useTranslation('pages');
  const navigate = useNavigate();
  const { attachmentId } = useParams<{ attachmentId: string }>();
  const queryClient = useQueryClient();
  const { locale, isLoading: configLoading } = useTenantConfig();

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [formData, setFormData] = useState(() => emptyLogbookForm());

  // Use existing hook instead of inline query
  const { data: entries, isLoading, error, refetch } = useLogbookEntries(attachmentId || "");

  // Create logbook entry mutation
  const createMutation = useMutation({
    mutationFn: async (entry: Omit<LogbookEntry, "id" | "supervisor_comments" | "supervisor_signature_url">) => {
      const { data } = await backendApi.post("/tvet/logbook-entries", entry);
      return data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["logbook-entries", attachmentId] });
      toast.success("Logbook entry created");
      setIsCreateDialogOpen(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast.error(`Failed to create entry: ${error.message}`);
    },
  });

  const handleCreate = () => {
    if (!formData.activities_description || !formData.entry_date) {
      toast.error("Date and activities are required");
      return;
    }

    createMutation.mutate({
      attachment_id: attachmentId!,
      entry_date: formData.entry_date,
      activities_description: formData.activities_description,
      skills_learned: formData.learnings,
      hours_worked: formData.hours_worked,
    });
  };

  const resetForm = () => {
    // INV-TIME-001: attachment_logbooks.entry_date is DATE; resets and dialog
    // openings must use the tenant calendar, not UTC or the viewer device.
    setFormData(emptyLogbookForm(tenantToday(locale.timezone)));
  };

  const openCreateDialog = () => {
    resetForm();
    setIsCreateDialogOpen(true);
  };

  const totalHours = entries?.reduce((sum: number, entry: LogbookEntry) => sum + (entry.hours_worked || 0), 0) || 0;
  const approvedCount = entries?.filter((e: LogbookEntry) => isEntryApproved(e)).length || 0;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
      </Box>
    );
  }
  // INV-TRUTH-001: a failed entry read is not zero entries/hours/approvals or
  // a genuinely empty logbook. Retry the same scoped read.
  if (error) return <ErrorState error={error} retry={() => void refetch()} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Tooltip title="Go back to attachments">
          <IconButton onClick={() => { void navigate("/tvet/attachments"); }} aria-label="Go back to attachments">
            <ArrowBackIcon sx={{ height: 20, width: 20 }} />
          </IconButton>
        </Tooltip>
        <PageHeader
          title={t("tvet.logbooks.title", "Attachment Logbook")}
          description={t("tvet.logbooks.description", "Weekly activity log and hours tracking")}
        />
      </Box>

      {/* Summary Cards */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Entries</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{entries?.length || 0}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Hours</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{totalHours}</Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'success.main' }}>Approved</CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {approvedCount} / {entries?.length || 0}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Add Entry Button */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button onClick={openCreateDialog} disabled={configLoading}>
          <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
          Add Entry
        </Button>
      </Box>

      {/* Logbook Entries */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {entries && entries.length > 0 ? (
          entries.map((entry: LogbookEntry) => (
            <Card key={entry.id}>
              <CardHeader sx={{ pb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <CardTitle sx={{ fontSize: '1rem' }}>
                    {formatDbDate(entry.entry_date, "EEEE, MMMM d, yyyy")}
                  </CardTitle>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Badge variant="outline">{entry.hours_worked || 0} hrs</Badge>
                    {isEntryApproved(entry) ? (
                      <Badge sx={{ bgcolor: 'success.light', color: 'success.main' }}>
                        <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                        Approved
                      </Badge>
                    ) : (
                      <Badge sx={{ bgcolor: 'warning.light', color: 'warning.main' }}>
                        <PendingIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                        Pending
                      </Badge>
                    )}
                  </Box>
                </Box>
              </CardHeader>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <div>
                  <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 0.5 }}>Activities</Box>
                  <Box component="p" sx={{ fontSize: '0.875rem' }}>{entry.activities_description}</Box>
                </div>
                {entry.skills_learned && (
                  <div>
                    <Box component="h4" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary', mb: 0.5 }}>
                      Skills/Learnings
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.875rem' }}>{entry.skills_learned}</Box>
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        ) : (
          <Card>
            <CardContent sx={{ py: 6, textAlign: 'center', color: 'text.secondary' }}>
              <p>No logbook entries yet</p>
              <Button
                variant="outline"
                sx={{ mt: 2 }}
                onClick={openCreateDialog}
              >
                Create first entry
              </Button>
            </CardContent>
          </Card>
        )}
      </Box>

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent sx={{ maxWidth: { sm: '500px' } }}>
          <DialogHeader>
            <DialogTitle>New Logbook Entry</DialogTitle>
            <DialogDescription>Record daily activities and learnings</DialogDescription>
          </DialogHeader>
          <Box sx={{ display: 'grid', gap: 2, py: 2 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="date">Date *</Label>
                <Input
                  id="date"
                  type="date"
                  value={formData.entry_date}
                  onChange={(e) => setFormData({ ...formData, entry_date: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="hours">Hours Worked</Label>
                <Input
                  id="hours"
                  type="number"
                  min={0}
                  max={24}
                  value={formData.hours_worked}
                  onChange={(e) =>
                    setFormData({ ...formData, hours_worked: parseInt(e.target.value) || 0 })
                  }
                />
              </Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="activities">Activities Performed *</Label>
              <Textarea
                id="activities"
                placeholder="Describe the tasks and activities you completed today..."
                rows={4}
                value={formData.activities_description}
                onChange={(e) => setFormData({ ...formData, activities_description: e.target.value })}
              />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="learnings">Skills/Learnings</Label>
              <Textarea
                id="learnings"
                placeholder="What new skills did you learn? Any insights gained?"
                rows={3}
                value={formData.learnings}
                onChange={(e) => setFormData({ ...formData, learnings: e.target.value })}
              />
            </Box>
          </Box>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending ? "Saving..." : "Save Entry"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
