/**
 * Grade Publishing Page
 * Allows exam officers to batch publish/release grades
 */

import { useState, useMemo } from "react";
import SendIcon from "@mui/icons-material/Send";
import { useAuth } from "@/contexts/AuthContext";
import { useAssessments, useUpdateAssessmentStatus } from "@/hooks/useGrades";
import { useSendGradeReleaseNotification } from "@/hooks/useNotifications";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";
import { fetchTerms } from "@/lib/api/admin";
import { fetchClasses } from "@/lib/api/classes";
import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import { VerifiedAssessmentsTable, RecentlyPublished } from "./GradePublishingTable";
import { PublishGradesDialog } from "./PublishGradesDialog";

export default function GradePublishing() {
  const { profile } = useAuth();
  const [termFilter, setTermFilter] = useState<string>("all");
  const [classFilter, setClassFilter] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishProgress, setPublishProgress] = useState(0);

  const { data: assessments, isLoading, refetch } = useAssessments();
  const updateStatus = useUpdateAssessmentStatus();
  const sendNotification = useSendGradeReleaseNotification();

  const { data: terms } = useQuery({
    queryKey: ["terms", profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];
      const data = await fetchTerms(profile.tenant_id);
      return data.map(t => ({ id: t.id, name: t.name, is_current: t.is_current }));
    },
    enabled: !!profile?.tenant_id,
  });

  // assessments.class_section_id FKs to the parent classes.id (a misnamed
  // column), so the class filter must offer classes.id values — source the
  // dropdown from the parent classes list, not class_sections.
  const { data: classOptions } = useQuery({
    queryKey: ["classes"],
    queryFn: async () => fetchClasses(),
  });

  const readyToPublish = useMemo(() => {
    if (!assessments) return [];
    return assessments.filter((a) => {
      if (a.status !== "verified") return false;
      if (termFilter !== "all" && a.term_id !== termFilter) return false;
      if (classFilter !== "all" && a.class_section_id !== classFilter) return false;
      return true;
    });
  }, [assessments, termFilter, classFilter]);

  const published = useMemo(() => {
    if (!assessments) return [];
    return assessments.filter((a) => a.status === "released");
  }, [assessments]);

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
    let notifiedCount = 0;
    let notificationFailures = 0;

    try {
      for (const id of idsToPublish) {
        const assessment = assessments?.find((a) => a.id === id);
        await updateStatus.mutateAsync({ id, status: "released" });

        if (assessment) {
          try {
            const notificationResult = await sendNotification.mutateAsync({
              assessmentId: id,
              assessmentName: assessment.name,
              courseName: assessment.subjects?.name || "Unknown Course",
              className: assessment.classes?.name || "Unknown Class",
            });
            notifiedCount += notificationResult?.notifiedCount ?? 0;
          } catch (notifError) {
            notificationFailures++;
            prodConsole.error("Notification error:", notifError);
          }
        }

        completed++;
        setPublishProgress((completed / idsToPublish.length) * 100);
      }

      if (notificationFailures > 0) {
        toast.warning(
          `${idsToPublish.length} assessment(s) published, but notification delivery failed for ${notificationFailures} assessment(s)`,
        );
      } else if (notifiedCount > 0) {
        toast.success(
          `${idsToPublish.length} assessment(s) published; ${notifiedCount} recipient(s) notified`,
        );
      } else {
        toast.success(
          `${idsToPublish.length} assessment(s) published; no notification recipients were reached`,
        );
      }
      setSelectedIds(new Set());
      setPublishDialogOpen(false);
      await refetch();
    } catch {
      toast.error("Failed to publish some assessments");
    } finally {
      setIsPublishing(false);
      setPublishProgress(0);
    }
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
      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' }, display: 'grid', gap: 2 }}>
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
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2 }}>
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
                {classOptions?.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id}>
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>
        </CardContent>
      </Card>

      <VerifiedAssessmentsTable
        readyToPublish={readyToPublish}
        selectedIds={selectedIds}
        onToggleSelect={toggleSelect}
        onSelectAll={selectAll}
      />

      <RecentlyPublished published={published} />

      <PublishGradesDialog
        open={publishDialogOpen}
        onOpenChange={setPublishDialogOpen}
        selectedCount={selectedIds.size}
        isPublishing={isPublishing}
        publishProgress={publishProgress}
        onPublish={() => { void handlePublish(); }}
      />
    </Box>
  );
}
