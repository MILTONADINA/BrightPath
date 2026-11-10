import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import SaveIcon from "@mui/icons-material/Save";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useBulkUpdateGrades } from "@/hooks/useBulkOperations";
import { useClassEnrollments } from "@/hooks/useEnrollments";
import { useAssessmentGrades } from "@/hooks/useGrades";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { Assessment } from "@/types/common";
import { fetchEffectiveGradeScale } from "@/lib/api/grades";
import { isStaleGradeBaseVersion } from "@/lib/api/grades/grade-base-version";
import { letterFromScale } from "@/lib/grades/letter-from-scale";

interface BulkGradeEntrySheetProps {
  assessment: Assessment;
}

interface GradeEntry {
  id?: string;
  student_id: string;
  student_name: string;
  admission_number: string;
  score: number | null;
  grade?: string;
  remarks?: string;
  changed: boolean;
  /** The saved grade's updated_at as last read; sent as base_version (BP-GRADE-DRAFT-001). */
  baseVersion?: string;
}

export function BulkGradeEntrySheet({ assessment }: BulkGradeEntrySheetProps) {
  const [gradeEntries, setGradeEntries] = useState<GradeEntry[]>([]);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const { data: enrollments } = useClassEnrollments(assessment.class_id);
  const { data: existingGrades } = useAssessmentGrades(assessment.id);
  const bulkUpdateMutation = useBulkUpdateGrades();
  const { data: gradeScale } = useQuery({
    queryKey: ["effective-grade-scale"],
    queryFn: fetchEffectiveGradeScale,
  });

  useEffect(() => {
    if (!enrollments) return;
    // Merge server data with current state so a background refetch of
    // `existingGrades` never clobbers rows the user is actively editing.
    // Rows with unsaved edits (changed === true) keep their in-progress
    // values; untouched rows are refreshed from the server.
    setGradeEntries((prev) =>
      enrollments.map((enrollment) => {
        const existing = prev.find((e) => e.student_id === enrollment.student_id);
        if (existing?.changed) {
          // Preserve the user's unsaved edit verbatim.
          return existing;
        }
        const existingGrade = existingGrades?.find((g) => g.student_id === enrollment.student_id);
        return {
          id: existingGrade?.id,
          student_id: enrollment.student_id,
          student_name: enrollment.students?.profiles?.full_name || "Unknown",
          admission_number: enrollment.students?.admission_number || "N/A",
          score: existingGrade?.score ? Number(existingGrade.score) : null,
          grade: existingGrade?.grade || undefined,
          remarks: existingGrade?.remarks || undefined,
          baseVersion: existingGrade?.updated_at ?? undefined,
          changed: false,
        };
      })
    );
  }, [enrollments, existingGrades]);

  const handleScoreChange = (studentId: string, value: string) => {
    const numValue = value === "" ? null : parseFloat(value);
    setGradeEntries((prev) =>
      prev.map((entry) =>
        entry.student_id === studentId
          ? {
            ...entry,
            score: numValue,
            grade:
              numValue !== null && assessment.total_marks
                ? letterFromScale(
                    (numValue / assessment.total_marks) * 100,
                    gradeScale,
                  ) ?? undefined
                : undefined,
            changed: true,
          }
          : entry
      )
    );
    setSaveStatus("idle");
  };

  const handleRemarksChange = (studentId: string, value: string) => {
    setGradeEntries((prev) =>
      prev.map((entry) =>
        entry.student_id === studentId ? { ...entry, remarks: value, changed: true } : entry
      )
    );
    setSaveStatus("idle");
  };

  const handleSave = async () => {
    // The backend CreateGradeDto requires subject_id as a non-empty UUID and
    // max_marks as an integer >= 1 (backend/src/grades/dto/create-grade.dto.ts).
    // A subject-less assessment (course_id === null) would send subject_id ""
    // and the BulkGradesArrayPipe (whitelist + forbidNonWhitelisted) 400s the
    // ENTIRE batch — every teacher's row silently fails. Block before the POST.
    if (!assessment.course_id) {
      setSaveStatus("error");
      toast.error(
        "This assessment is not linked to a subject. Set a subject before entering grades."
      );
      setTimeout(() => setSaveStatus("idle"), 3000);
      return;
    }

    // Map sheet rows to the backend CreateGradeDto shape consumed by
    // POST /grades/bulk-upsert: score->marks_obtained, grade->letter_grade,
    // and subject_id/term_id/class_id/max_marks sourced from the assessment.
    // max_marks must be >= 1; fall back to the service default of 100 rather
    // than 0 when the assessment has no explicit total_marks.
    const maxMarks = assessment.total_marks ?? 100;
    const changedEntries = gradeEntries
      .filter((entry) => entry.changed && entry.score !== null)
      .map((entry) => ({
        student_id: entry.student_id,
        subject_id: assessment.course_id!,
        assessment_id: assessment.id,
        term_id: assessment.term_id,
        class_id: assessment.class_id,
        marks_obtained: entry.score!,
        max_marks: maxMarks,
        letter_grade: entry.grade,
        remarks: entry.remarks,
        ...(entry.baseVersion ? { base_version: entry.baseVersion } : {}),
      }));

    if (changedEntries.length === 0) return;

    setSaveStatus("saving");
    try {
      await bulkUpdateMutation.mutateAsync({ grades: changedEntries });
      setSaveStatus("saved");
      setGradeEntries((prev) => prev.map((entry) => ({ ...entry, changed: false })));
      setTimeout(() => setSaveStatus("idle"), 2000);
    } catch (error) {
      if (isStaleGradeBaseVersion(error)) {
        // Nothing was saved and the hook has refetched the sheet. Clear the unsaved
        // flags so the rows reload from the server, rather than re-sending a version
        // the server no longer holds; the user was told the edits were not saved.
        setGradeEntries((prev) => prev.map((entry) => ({ ...entry, changed: false })));
      }
      setSaveStatus("error");
      setTimeout(() => setSaveStatus("idle"), 3000);
    }
  };

  const changedCount = gradeEntries.filter((e) => e.changed).length;

  return (
    <Card>
      <CardHeader sx={{ p: { md: 3 } }}>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', lg: 'row' }, alignItems: { xs: 'flex-start', lg: 'center' }, justifyContent: 'space-between', gap: { xs: 2.5, sm: 2, md: 1.5 } }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Grade Entry Spreadsheet</CardTitle>
            <CardDescription sx={{ fontSize: { md: '0.875rem' }, mt: { sm: 0.5 } }}>
              {assessment.name} - Total Marks: {assessment.total_marks}
              {assessment.passing_marks && ` | Pass: ${assessment.passing_marks}`}
            </CardDescription>
          </Box>
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'center' }, gap: { xs: 1.5, sm: 1 }, width: { xs: '100%', lg: 'auto' } }}>
            {!assessment.course_id && (
              <Badge variant="outline" sx={{ fontSize: { md: '0.75rem' }, px: { md: 1 }, py: { md: 0.25 }, justifyContent: 'center', color: 'warning.main' }}>
                <ErrorIcon sx={{ mr: { sm: 0.5 }, height: { md: 12 }, width: { md: 12 } }} />
                No subject linked
              </Badge>
            )}
            {changedCount > 0 && (
              <Badge variant="secondary" sx={{ fontSize: { md: '0.75rem' }, px: { md: 1 }, py: { md: 0.25 }, justifyContent: 'center' }}>
                <ErrorIcon sx={{ mr: { sm: 0.5 }, height: { md: 12 }, width: { md: 12 } }} />
                {changedCount} unsaved
              </Badge>
            )}
            {saveStatus === "saved" && (
              <Badge variant="default" sx={{ fontSize: { md: '0.75rem' }, px: { md: 1 }, py: { md: 0.25 }, justifyContent: 'center' }}>
                <CheckCircleIcon sx={{ mr: { sm: 0.5 }, height: { md: 12 }, width: { md: 12 } }} />
                Saved
              </Badge>
            )}
            <Button
              onClick={() => { void handleSave(); /* handleSave catches its own errors */ }}
              disabled={changedCount === 0 || saveStatus === "saving" || !assessment.course_id}
sx={{ minHeight: { md: '40px' }, fontSize: { md: '0.875rem' } }}
            >
              {saveStatus === "saving" ? (
                <>
                  <CircularProgress sx={{ mr: { sm: 1 }, height: { md: 16 }, width: { md: 16 }, animation: 'spin 1s linear infinite' }} />
                  Saving...
                </>
              ) : (
                <>
                  <SaveIcon sx={{ mr: { sm: 1 }, height: { md: 16 }, width: { md: 16 } }} />
                  Save All
                </>
              )}
            </Button>
          </Box>
        </Box>
      </CardHeader>
      <CardContent>
        <ScrollArea sx={{ height: '600px' }}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead sx={{ width: '50px' }}>#</TableHead>
                <TableHead>Admission No.</TableHead>
                <TableHead>Student Name</TableHead>
                <TableHead sx={{ width: '120px' }}>Score</TableHead>
                <TableHead sx={{ width: '80px' }}>Grade</TableHead>
                <TableHead sx={{ width: '200px' }}>Remarks</TableHead>
                <TableHead sx={{ width: '80px' }}>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {gradeEntries.map((entry, index) => (
                <TableRow key={entry.student_id} sx={entry.changed ? { bgcolor: 'warning.50' } : {}}>
                  <TableCell>{index + 1}</TableCell>
                  <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{entry.admission_number}</TableCell>
                  <TableCell sx={{ fontWeight: 500 }}>{entry.student_name}</TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      min="0"
                      max={assessment.total_marks || undefined}
                      step="0.5"
                      value={entry.score ?? ""}
                      onChange={(e) => handleScoreChange(entry.student_id, e.target.value)}
                      sx={{ width: '100%' }}
                    />
                  </TableCell>
                  <TableCell>
                    <Badge variant={entry.grade ? "default" : "outline"}>
                      {entry.grade || "-"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Input
                      value={entry.remarks || ""}
                      onChange={(e) => handleRemarksChange(entry.student_id, e.target.value)}
                      placeholder="Optional"
                      sx={{ width: '100%' }}
                    />
                  </TableCell>
                  <TableCell>
                    {entry.changed ? (
                      <Badge variant="secondary">Pending</Badge>
                    ) : entry.score !== null ? (
                      <Badge variant="default">Saved</Badge>
                    ) : (
                      <Badge variant="outline">Empty</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
