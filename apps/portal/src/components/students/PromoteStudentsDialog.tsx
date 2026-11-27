import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import WarningIcon from "@mui/icons-material/Warning";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useBulkPromoteStudents } from "@/hooks/useBulkOperations";
import { useAcademicYears, useClassSections } from "@/hooks/useAcademicData";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ClassSectionWithDetails } from "@/types/database";
import { useTenantConfig } from "@/hooks/useTenantConfig";
import { tenantToday } from "@/lib/date/tenant-day";
import { BulkPartialResultAlert } from "@/components/shared/BulkPartialResultAlert";
import { prodConsole } from "@/lib/production-logger";

interface EnrollmentItem {
  id: string;
  student_id?: string;
  class_section_id?: string;
}

interface PromoteStudentsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  enrollments: EnrollmentItem[];
  currentClassSection: ClassSectionWithDetails;
}

export function PromoteStudentsDialog({
  open,
  onOpenChange,
  enrollments,
  currentClassSection,
}: PromoteStudentsDialogProps) {
  const [newClassSectionId, setNewClassSectionId] = useState("");
  const [newAcademicYearId, setNewAcademicYearId] = useState("");
  const [selectedEnrollmentIds, setSelectedEnrollmentIds] = useState<string[]>([]);

  const { data: classSections } = useClassSections();
  const { data: academicYears } = useAcademicYears();
  const promoteMutation = useBulkPromoteStudents();
  const { locale } = useTenantConfig();
  const enrollmentIdsKey = enrollments.map((enrollment) => enrollment.id).join("|");

  useEffect(() => {
    if (open) {
      setSelectedEnrollmentIds(enrollmentIdsKey ? enrollmentIdsKey.split("|") : []);
    }
  }, [open, enrollmentIdsKey]);

  // R121-35 / INV-TIME-001: academic-year start_date is a tenant calendar day;
  // select the next day lexically against the tenant's day, never this device.
  const today = tenantToday(locale?.timezone);
  const nextYear = academicYears?.find((year) => !year.is_current && year.start_date.slice(0, 10) > today);

  // toGradeLevelId is REQUIRED by the batch-promote endpoint — derive it from
  // the selected destination class section (each class row carries grade_level_id).
  const newSection = classSections?.find((s) => s.id === newClassSectionId);
  const newGradeLevelId = (newSection as { grade_level_id?: string } | undefined)?.grade_level_id ?? "";

  const handlePromote = async () => {
    try {
      if (!newClassSectionId || !newAcademicYearId || !newGradeLevelId) return;

      const result = await promoteMutation.mutateAsync({
        enrollmentIds: selectedEnrollmentIds,
        newClassSectionId,
        newGradeLevelId,
        newAcademicYearId,
      });

      if (result.failed > 0) {
        setSelectedEnrollmentIds(
          result.outcomes
            .filter((outcome) => outcome.status === "failed")
            .map((outcome) => outcome.requestedId),
        );
        return;
      }

      promoteMutation.reset?.();
      onOpenChange(false);
      setNewClassSectionId("");
      setNewAcademicYearId("");
    } catch (error: unknown) {
      // useBulkPromoteStudents.onError already toasts; log for diagnostics.
      prodConsole.error("[PromoteStudentsDialog] Promotion failed:", error);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '2xl' }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <TrendingUpIcon sx={{ height: 20, width: 20 }} />
            Promote Students
          </DialogTitle>
          <DialogDescription>
            Promote {selectedEnrollmentIds.length} students from <strong>{currentClassSection?.name}</strong> to a new class
          </DialogDescription>
        </DialogHeader>

        <Alert>
          <WarningIcon sx={{ height: 16, width: 16 }} />
          <AlertDescription>
            This action will:
            <Box component="ul" sx={{ listStyleType: 'disc', listStylePosition: 'inside', mt: 1, display: 'flex', flexDirection: 'column', gap: 0.5, fontSize: '0.875rem' }}>
              <li>Mark current enrollments as "completed"</li>
              <li>Create new enrollments in the selected class</li>
              <li>Preserve all historical records (grades, attendance, etc.)</li>
            </Box>
          </AlertDescription>
        </Alert>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ bgcolor: 'action.hover', p: 2, borderRadius: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Current Class:</Box>
              <Badge variant="outline">{currentClassSection?.name}</Badge>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Students to Promote:</Box>
              <Badge>{selectedEnrollmentIds.length}</Badge>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>New Academic Year *</Label>
            <Select value={newAcademicYearId} onValueChange={setNewAcademicYearId}>
              <SelectTrigger>
                <SelectValue placeholder="Select academic year" />
              </SelectTrigger>
              <SelectContent>
                {academicYears?.map((year) => (
                  <SelectItem key={year.id} value={year.id}>
                    {year.name} {year.is_current && "(Current)"}
                    {nextYear?.id === year.id && " (Next Year)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>New Class</Label>
            <Select value={newClassSectionId} onValueChange={setNewClassSectionId}>
              <SelectTrigger>
                <SelectValue placeholder="Select class" />
              </SelectTrigger>
              <SelectContent>
                {classSections
                  ?.filter((section) => section.id !== currentClassSection?.id)
                  .map((section) => (
                    <SelectItem key={section.id} value={section.id}>
                      {section.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </Box>

          {newClassSectionId && newAcademicYearId && (

            <Box sx={{ border: 1, borderColor: 'primary.main', borderRadius: 2, p: 2, bgcolor: 'primary.light', opacity: 0.85 }}>
              <Box component="p" sx={{ fontWeight: 600, fontSize: '0.875rem', mb: 1 }}>Promotion Summary:</Box>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>
                <strong>{selectedEnrollmentIds.length} students</strong> will be promoted from{" "}
                <strong>{currentClassSection?.name}</strong> to{" "}
                <strong>{classSections?.find((c) => c.id === newClassSectionId)?.name}</strong> for{" "}
                <strong>{academicYears?.find((y) => y.id === newAcademicYearId)?.name}</strong>
              </Box>
            </Box>
          )}
          <BulkPartialResultAlert outcomes={promoteMutation.data?.outcomes} />
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => { void handlePromote(); }}
            disabled={selectedEnrollmentIds.length === 0 || !newClassSectionId || !newGradeLevelId || !newAcademicYearId || promoteMutation.isPending}
          >
            {promoteMutation.isPending ? (
              <>
                <CircularProgress size={16} sx={{ mr: 1 }} />
                Promoting...
              </>
            ) : (
              `Promote ${selectedEnrollmentIds.length} Students`
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
