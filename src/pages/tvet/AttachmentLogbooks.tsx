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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLogbookEntries } from "@/hooks/useTvet";
import { format } from "date-fns";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";

interface LogbookEntry {
  id: string;
  attachment_id: string;
  entry_date: string;
  activities_description: string;
  skills_learned?: string;
  hours_worked?: number;
  supervisor_approved: boolean;
  supervisor_approved_at?: string;
}

export default function AttachmentLogbooks() {
  const { t } = useTranslation('pages');
  const navigate = useNavigate();
  const { attachmentId } = useParams<{ attachmentId: string }>();
  const queryClient = useQueryClient();

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    entry_date: new Date().toISOString().split("T")[0],
    activities_description: "",
    learnings: "",
    hours_worked: 8,
  });

  // Use existing hook instead of inline query
  const { data: entries, isLoading } = useLogbookEntries(attachmentId || "");

  // Create logbook entry mutation
  const createMutation = useMutation({
    mutationFn: async (entry: Omit<LogbookEntry, "id" | "supervisor_approved" | "supervisor_approved_at">) => {
      const { data, error } = await supabase
        .from("attachment_logbooks")
        .insert({
          ...entry,
          ...entry,
          // supervisor_approved: false, // Defaulted in DB or not in insert type
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logbook-entries", attachmentId] });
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
    setFormData({
      entry_date: new Date().toISOString().split("T")[0],
      activities_description: "",
      learnings: "",
      hours_worked: 8,
    });
  };

  const totalHours = entries?.reduce((sum, entry) => sum + (entry.hours_worked || 0), 0) || 0;
  const approvedCount = entries?.filter((e) => e.supervisor_approved).length || 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Tooltip title="Go back to attachments">
          <IconButton onClick={() => navigate("/tvet/attachments")} aria-label="Go back to attachments">
            <ArrowBackIcon className="h-5 w-5" />
          </IconButton>
        </Tooltip>
        <PageHeader
          title="Attachment Logbook"
          description="Weekly activity log and hours tracking"
        />
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Entries</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{entries?.length || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Hours</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalHours}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-600">Approved</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {approvedCount} / {entries?.length || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Add Entry Button */}
      <div className="flex justify-end">
        <Button onClick={() => setIsCreateDialogOpen(true)}>
          <AddIcon className="mr-2 h-4 w-4" />
          Add Entry
        </Button>
      </div>

      {/* Logbook Entries */}
      <div className="space-y-4">
        {entries && entries.length > 0 ? (
          entries.map((entry) => (
            <Card key={entry.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">
                    {format(new Date(entry.entry_date), "EEEE, MMMM d, yyyy")}
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{entry.hours_worked || 0} hrs</Badge>
                    {entry.supervisor_approved ? (
                      <Badge className="bg-green-100 text-green-800">
                        <CheckCircleIcon className="h-3 w-3 mr-1" />
                        Approved
                      </Badge>
                    ) : (
                      <Badge className="bg-yellow-100 text-yellow-800">
                        <PendingIcon className="h-3 w-3 mr-1" />
                        Pending
                      </Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <h4 className="text-sm font-medium text-muted-foreground mb-1">Activities</h4>
                  <p className="text-sm">{entry.activities_description}</p>
                </div>
                {entry.skills_learned && (
                  <div>
                    <h4 className="text-sm font-medium text-muted-foreground mb-1">
                      Skills/Learnings
                    </h4>
                    <p className="text-sm">{entry.skills_learned}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        ) : (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <p>No logbook entries yet</p>
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => setIsCreateDialogOpen(true)}
              >
                Create first entry
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Create Dialog */}
      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>New Logbook Entry</DialogTitle>
            <DialogDescription>Record daily activities and learnings</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="date">Date *</Label>
                <Input
                  id="date"
                  type="date"
                  value={formData.entry_date}
                  onChange={(e) => setFormData({ ...formData, entry_date: e.target.value })}
                />
              </div>
              <div className="space-y-2">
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
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="activities">Activities Performed *</Label>
              <Textarea
                id="activities"
                placeholder="Describe the tasks and activities you completed today..."
                rows={4}
                value={formData.activities_description}
                onChange={(e) => setFormData({ ...formData, activities_description: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="learnings">Skills/Learnings</Label>
              <Textarea
                id="learnings"
                placeholder="What new skills did you learn? Any insights gained?"
                rows={3}
                value={formData.learnings}
                onChange={(e) => setFormData({ ...formData, learnings: e.target.value })}
              />
            </div>
          </div>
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
    </div>
  );
}
