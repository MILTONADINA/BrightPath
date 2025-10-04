import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle, XCircle, Send, AlertTriangle } from "lucide-react";

interface GradeWorkflowActionsProps {
  assessmentId: string;
  currentStatus: string;
  userRole: string;
  canProgress: boolean;
  blockers?: string[];
}

export function GradeWorkflowActions({
  assessmentId,
  currentStatus,
  userRole,
  canProgress,
  blockers = [],
}: GradeWorkflowActionsProps) {
  const [comments, setComments] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const progressWorkflow = useMutation({
    mutationFn: async ({ action, comments }: { action: string; comments?: string }) => {
      const updates: Record<string, string | undefined> = { updated_at: new Date().toISOString() };

      switch (action) {
        case "submit":
          updates.workflow_status = "submitted";
          break;
        case "hod_verify":
          updates.workflow_status = "hod_verified";
          updates.hod_verified_by = (await supabase.auth.getUser()).data.user?.id;
          updates.hod_verified_at = new Date().toISOString();
          updates.hod_comments = comments;
          break;
        case "exam_verify":
          updates.workflow_status = "exam_verified";
          updates.exam_verified_by = (await supabase.auth.getUser()).data.user?.id;
          updates.exam_verified_at = new Date().toISOString();
          updates.exam_comments = comments;
          break;
        case "release":
          updates.workflow_status = "released";
          updates.released_by = (await supabase.auth.getUser()).data.user?.id;
          updates.released_at = new Date().toISOString();
          updates.release_comments = comments;
          break;
        case "reject":
          updates.workflow_status = "draft";
          break;
      }

      const { error } = await supabase
        .from('assessments')
        .update(updates)
        .eq('id', assessmentId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assessment', assessmentId] });
      queryClient.invalidateQueries({ queryKey: ['assessments'] });
      toast({
        title: 'Workflow updated',
        description: 'Assessment status has been updated successfully',
      });
      setComments("");
    },
    onError: (error: Error) => {
      toast({
        title: 'Failed to update workflow',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const getStatusBadge = (status: string) => {
    const config = {
      draft: { variant: "secondary" as const, label: "Draft" },
      submitted: { variant: "default" as const, label: "Submitted" },
      hod_verified: { variant: "default" as const, label: "HOD Verified" },
      exam_verified: { variant: "default" as const, label: "Exam Verified" },
      released: { variant: "default" as const, label: "Released" },
    };

    const { variant, label } = config[status as keyof typeof config] || config.draft;
    return <Badge variant={variant}>{label}</Badge>;
  };

  const getAvailableActions = () => {
    const actions = [];

    if (currentStatus === "draft" && userRole === "teacher") {
      actions.push({
        action: "submit",
        label: "Submit for Verification",
        icon: Send,
        variant: "default" as const,
      });
    }

    if (currentStatus === "submitted" && userRole === "hod") {
      actions.push(
        {
          action: "hod_verify",
          label: "Approve (HOD)",
          icon: CheckCircle,
          variant: "default" as const,
        },
        {
          action: "reject",
          label: "Send Back",
          icon: XCircle,
          variant: "outline" as const,
        }
      );
    }

    if (currentStatus === "hod_verified" && userRole === "exam_officer") {
      actions.push(
        {
          action: "exam_verify",
          label: "Verify (Exam Officer)",
          icon: CheckCircle,
          variant: "default" as const,
        },
        {
          action: "reject",
          label: "Send Back",
          icon: XCircle,
          variant: "outline" as const,
        }
      );
    }

    if (currentStatus === "exam_verified" && userRole === "principal") {
      actions.push(
        {
          action: "release",
          label: "Release Results",
          icon: Send,
          variant: "default" as const,
        },
        {
          action: "reject",
          label: "Send Back",
          icon: XCircle,
          variant: "outline" as const,
        }
      );
    }

    return actions;
  };

  const actions = getAvailableActions();

  if (actions.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Workflow Actions</CardTitle>
          {getStatusBadge(currentStatus)}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {!canProgress && blockers.length > 0 && (
          <div className="p-3 border border-warning bg-warning/10 rounded-lg">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-5 w-5 text-warning mt-0.5" />
              <div>
                <p className="font-medium text-sm">Cannot progress workflow:</p>
                <ul className="list-disc list-inside text-sm text-muted-foreground mt-1">
                  {blockers.map((blocker, i) => (
                    <li key={i}>{blocker}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <label className="text-sm font-medium">Comments (optional)</label>
          <Textarea
            placeholder="Add comments for this workflow action..."
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            rows={3}
          />
        </div>

        <div className="flex gap-2">
          {actions.map(({ action, label, icon: Icon, variant }) => (
            <Button
              key={action}
              variant={variant}
              onClick={() => progressWorkflow.mutate({ action, comments })}
              disabled={!canProgress || progressWorkflow.isPending}
            >
              <Icon className="mr-2 h-4 w-4" />
              {label}
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
