/**
 * Grade Publishing Page
 * Allows exam officers to batch publish/release grades
 */

import { useState, useMemo } from "react";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import SendIcon from "@mui/icons-material/Send";
import { useAuth } from "@/contexts/AuthContext";
import { useAssessments, useUpdateAssessmentStatus } from "@/hooks/useGrades";
import { useSendGradeReleaseNotification } from "@/hooks/useNotifications";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";

export default function GradePublishing() {
  const { profile } = useAuth();
  const [termFilter, setTermFilter] = useState<string>("all");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishProgress, setPublishProgress] = useState(0);

  // Fetch assessments
  const { data: assessments, isLoading, refetch } = useAssessments();
  const updateStatus = useUpdateAssessmentStatus();
  const sendNotification = useSendGradeReleaseNotification();

  // Fetch terms for filter
  const { data: terms } = useQuery({
    queryKey: ["terms", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      const { data, error } = await supabase
        .from("terms")
        .select("id, name, is_current")
        .eq("school_id", profile.school_id)
        .order("start_date", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.school_id,
  });

  // Fetch classes for filter
  const { data: classSections } = useQuery({
    queryKey: ["class-sections", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      const { data, error } = await supabase
        .from("class_sections")
        .select("id, name")
        .eq("school_id", profile.school_id)
        .order("name");
      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.school_id,
  });

  // Filter assessments - only show verified ones ready to publish
  const readyToPublish = useMemo(() => {
    if (!assessments) return [];
    return assessments.filter((a) => {
      // Show verified assessments that haven't been released
      if (a.status !== "verified") return false;
      if (termFilter !== "all" && a.term_id !== termFilter) return false;
      if (classFilter !== "all" && a.class_id !== classFilter)
        return false;
      return true;
    });
  }, [assessments, termFilter, classFilter]);

  // Already published assessments
  const published = useMemo(() => {
    if (!assessments) return [];
    return assessments.filter((a) => a.status === "released");
  }, [assessments]);

  // Stats
  const stats = useMemo(() => {
    if (!assessments) return { verified: 0, released: 0, pending: 0 };
    return {
      verified: assessments.filter((a) => a.status === "verified").length,
      released: assessments.filter((a) => a.status === "released").length,
      pending: assessments.filter((a) =>
        ["draft", "submitted", "pending"].includes(a.status || "draft")
      ).length,
    };
  }, [assessments]);

  const toggleSelect = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const selectAll = () => {
    if (selectedIds.size === readyToPublish.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(readyToPublish.map((a) => a.id)));
    }
  };

  const handlePublish = async () => {
    if (selectedIds.size === 0) return;

    setIsPublishing(true);
    setPublishProgress(0);

    const idsToPublish = Array.from(selectedIds);
    let completed = 0;

    try {
      for (const id of idsToPublish) {
        const assessment = assessments?.find((a) => a.id === id);
        await updateStatus.mutateAsync({ id, status: "released" });

        // Send notifications for each published assessment
        if (assessment) {
          try {
            await sendNotification.mutateAsync({
              assessmentId: id,
              assessmentName: assessment.name,
              courseName: assessment.courses?.name || "Unknown Course",
              className: assessment.classes?.name || "Unknown Class",
            });
          } catch (notifError) {
            console.error("Notification error:", notifError);
          }
        }

        completed++;
        setPublishProgress((completed / idsToPublish.length) * 100);
      }

      toast.success(
        `${idsToPublish.length} assessment(s) published and notifications sent`
      );
      setSelectedIds(new Set());
      setPublishDialogOpen(false);
      refetch();
    } catch (error) {
      toast.error("Failed to publish some assessments");
    } finally {
      setIsPublishing(false);
      setPublishProgress(0);
    }
  };

  const getStatusBadge = (status: string | null, releasedAt: string | null) => {
    if (releasedAt || status === "released") {
      return (
        <Badge variant="default" className="bg-green-600">
          <CheckCircleIcon className="h-3 w-3 mr-1" />
          Released
        </Badge>
      );
    }
    if (status === "verified") {
      return (
        <Badge variant="secondary">
          <FactCheckIcon className="h-3 w-3 mr-1" />
          Verified
        </Badge>
      );
    }
    return (
      <Badge variant="outline">
        <AccessTimeIcon className="h-3 w-3 mr-1" />
        {status || "draft"}
      </Badge>
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Publish Grades"
        description="Release verified grades to students and parents"
        actions={
          selectedIds.size > 0 ? (
            <Button onClick={() => setPublishDialogOpen(true)}>
              <SendIcon className="mr-2 h-4 w-4" />
              Publish Selected ({selectedIds.size})
            </Button>
          ) : undefined
        }
      />

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Ready to Publish
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {stats.verified}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Published
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {stats.released}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Still Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-muted-foreground">
              {stats.pending}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4">
            <Select value={termFilter} onValueChange={setTermFilter}>
              <SelectTrigger className="w-full md:w-[200px]">
                <SelectValue placeholder="All Terms" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Terms</SelectItem>
                {terms?.map((term) => (
                  <SelectItem key={term.id} value={term.id}>
                    {term.name} {term.is_current && "(Current)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={classFilter} onValueChange={setClassFilter}>
              <SelectTrigger className="w-full md:w-[200px]">
                <SelectValue placeholder="All Classes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Classes</SelectItem>
                {classSections?.map((cs) => (
                  <SelectItem key={cs.id} value={cs.id}>
                    {cs.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Ready to Publish Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Verified Assessments</CardTitle>
              <CardDescription>
                Select assessments to publish grades to students and parents
              </CardDescription>
            </div>
            {readyToPublish.length > 0 && (
              <Button variant="outline" size="sm" onClick={selectAll}>
                {selectedIds.size === readyToPublish.length
                  ? "Deselect All"
                  : "Select All"}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {readyToPublish.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">
                    <Checkbox
                      checked={
                        selectedIds.size === readyToPublish.length &&
                        readyToPublish.length > 0
                      }
                      onCheckedChange={selectAll}
                    />
                  </TableHead>
                  <TableHead>Assessment</TableHead>
                  <TableHead>Course</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {readyToPublish.map((assessment) => (
                  <TableRow key={assessment.id}>
                    <TableCell>
                      <Checkbox
                        checked={selectedIds.has(assessment.id)}
                        onCheckedChange={() => toggleSelect(assessment.id)}
                      />
                    </TableCell>
                    <TableCell className="font-medium">
                      {assessment.name}
                    </TableCell>
                    <TableCell>{assessment.courses?.name || "N/A"}</TableCell>
                    <TableCell>
                      {assessment.classes?.name || "N/A"}
                    </TableCell>
                    <TableCell>
                      {assessment.date
                        ? format(parseISO(assessment.date), "MMM d, yyyy")
                        : "N/A"}
                    </TableCell>
                    <TableCell>
                      {getStatusBadge(assessment.status, null)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="py-12 text-center">
              <FactCheckIcon className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-muted-foreground">
                No verified assessments ready to publish
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                Assessments must be verified before they can be published
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recently Published */}
      {published.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircleIcon className="h-5 w-5 text-green-600" />
              Recently Published
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {published.slice(0, 5).map((assessment) => (
                <div
                  key={assessment.id}
                  className="flex items-center justify-between p-3 border rounded-lg bg-green-50/50"
                >
                  <div>
                    <p className="font-medium">{assessment.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {assessment.courses?.name} •{" "}
                      {assessment.classes?.name}
                    </p>
                  </div>
                  <div className="text-right text-sm text-muted-foreground">
                    {assessment.status === "released" && <span>Released</span>}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Publish Confirmation Dialog */}
      <Dialog open={publishDialogOpen} onOpenChange={setPublishDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publish Grades</DialogTitle>
            <DialogDescription>
              You are about to publish {selectedIds.size} assessment(s). This
              will make grades visible to students and parents.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="flex items-center gap-4 p-4 bg-yellow-50 rounded-lg border border-yellow-200">
              <ErrorIcon className="h-6 w-6 text-yellow-600" />
              <div>
                <p className="font-medium text-yellow-800">This action will:</p>
                <ul className="text-sm text-yellow-700 list-disc list-inside mt-1">
                  <li>Make grades visible to students and parents</li>
                  <li>Update the released_at timestamp</li>
                  <li>Parents and students will be notified</li>
                </ul>
              </div>
            </div>
            {isPublishing && (
              <div className="mt-4">
                <Progress value={publishProgress} className="h-2" />
                <p className="text-sm text-muted-foreground mt-2 text-center">
                  Publishing... {Math.round(publishProgress)}%
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setPublishDialogOpen(false)}
              disabled={isPublishing}
            >
              Cancel
            </Button>
            <Button onClick={handlePublish} disabled={isPublishing}>
              {isPublishing
                ? "Publishing..."
                : `Publish ${selectedIds.size} Assessment(s)`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
