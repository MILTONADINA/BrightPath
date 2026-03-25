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
import { prodConsole } from "@/lib/production-logger";
import { fetchTerms } from "@/lib/api/admin";
import { fetchClassSections } from "@/lib/api/classes";
import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";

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
    queryKey: ["terms", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const data = await fetchTerms(profile.tenant_id);
      // Map to match expected shape (id, name, is_current)
      return data.map(t => ({ id: t.id, name: t.name, is_current: t.is_current }));
    },
    enabled: !!profile?.tenant_id,
  });

  // Fetch classes for filter
  const { data: classSections } = useQuery({
    queryKey: ["class-sections"],
    queryFn: async () => {
      return fetchClassSections();
    },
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
            prodConsole.error("Notification error:", notifError);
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
    } catch (_error) {
      toast.error("Failed to publish some assessments");
    } finally {
      setIsPublishing(false);
      setPublishProgress(0);
    }
  };

  const getStatusBadge = (status: string | null, releasedAt: string | null) => {
    if (releasedAt || status === "released") {
      return (
        <Badge variant="default" sx={{ bgcolor: 'success.main' }}>
          <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
          Released
        </Badge>
      );
    }
    if (status === "verified") {
      return (
        <Badge variant="secondary">
          <FactCheckIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
          Verified
        </Badge>
      );
    }
    return (
      <Badge variant="outline">
        <AccessTimeIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
        {status || "draft"}
      </Badge>
    );
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Publish Grades"
        description="Release verified grades to students and parents"
        actions={
          selectedIds.size > 0 ? (
            <Button onClick={() => setPublishDialogOpen(true)}>
              <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Publish Selected ({selectedIds.size})
            </Button>
          ) : undefined
        }
      />

      {/* Stats */}
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Ready to Publish
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'yellow.600' }}>
              {stats.verified}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Published
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>
              {stats.released}
            </Box>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'text.secondary' }}>
              Still Pending
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'text.secondary' }}>
              {stats.pending}
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Filters */}
      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ flexDirection: { md: 'row' } ,  display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Select value={termFilter} onValueChange={setTermFilter}>
              <SelectTrigger sx={{ width: { md: '200px' } }}>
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
              <SelectTrigger sx={{ width: { md: '200px' } }}>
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
          </Box>
        </CardContent>
      </Card>

      {/* Ready to Publish Table */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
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
          </Box>
        </CardHeader>
        <CardContent>
          {readyToPublish.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead sx={{ width: 48 }}>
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
                    <TableCell sx={{ fontWeight: 500 }}>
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
            <Box sx={{ py: 6, textAlign: 'center' }}>
              <FactCheckIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.5 }} />
              <Box component="p" sx={{ color: 'text.secondary' }}>
                No verified assessments ready to publish
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
                Assessments must be verified before they can be published
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Recently Published */}
      {published.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
              Recently Published
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {published.slice(0, 5).map((assessment) => (
                <Box
                  key={assessment.id} className="bg-green-50/50" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: '8px' }}>
                  <div>
                    <Box component="p" sx={{ fontWeight: 500 }}>{assessment.name}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {assessment.courses?.name} •{" "}
                      {assessment.classes?.name}
                    </Box>
                  </div>
                  <Box sx={{ textAlign: 'right', fontSize: '0.875rem', color: 'text.secondary' }}>
                    {assessment.status === "released" && <span>Released</span>}
                  </Box>
                </Box>
              ))}
            </Box>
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
          <Box sx={{ py: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 2, bgcolor: 'yellow.50', borderRadius: '8px', border: 1, borderColor: 'yellow.200' }}>
              <ErrorIcon sx={{ height: 24, width: 24, color: 'warning.main' }} />
              <div>
                <Box component="p" sx={{ fontWeight: 500, color: 'warning.main' }}>This action will:</Box>
                <Box component="ul" sx={{ fontSize: '0.875rem', color: 'warning.main', listStyleType: 'disc', listStylePosition: 'inside', mt: 0.5 }}>
                  <li>Make grades visible to students and parents</li>
                  <li>Update the released_at timestamp</li>
                  <li>Parents and students will be notified</li>
                </Box>
              </div>
            </Box>
            {isPublishing && (
              <Box sx={{ mt: 2 }}>
                <Progress value={publishProgress} sx={{ height: 8 }} />
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1, textAlign: 'center' }}>
                  Publishing... {Math.round(publishProgress)}%
                </Box>
              </Box>
            )}
          </Box>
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
    </Box>
  );
}
