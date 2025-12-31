import { useState, useEffect } from "react";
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
import { Assessment } from "@/types/common";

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
}

export function BulkGradeEntrySheet({ assessment }: BulkGradeEntrySheetProps) {
  const [gradeEntries, setGradeEntries] = useState<GradeEntry[]>([]);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const { data: enrollments } = useClassEnrollments(assessment.class_id);
  const { data: existingGrades } = useAssessmentGrades(assessment.id);
  const bulkUpdateMutation = useBulkUpdateGrades();

  useEffect(() => {
    if (enrollments) {
      const entries: GradeEntry[] = enrollments.map((enrollment) => {
        const existingGrade = existingGrades?.find((g) => g.student_id === enrollment.student_id);
        return {
          id: existingGrade?.id,
          student_id: enrollment.student_id,
          student_name: enrollment.students?.profiles?.full_name || "Unknown",
          admission_number: enrollment.students?.admission_number || "N/A",
          score: existingGrade?.score ? Number(existingGrade.score) : null,
          grade: existingGrade?.grade || undefined,
          remarks: existingGrade?.remarks || undefined,
          changed: false,
        };
      });
      setGradeEntries(entries);
    }
  }, [enrollments, existingGrades]);

  const handleScoreChange = (studentId: string, value: string) => {
    const numValue = value === "" ? null : parseFloat(value);
    setGradeEntries((prev) =>
      prev.map((entry) =>
        entry.student_id === studentId
          ? {
            ...entry,
            score: numValue,
            grade: numValue !== null && assessment.total_marks ? calculateGrade(numValue, assessment.total_marks) : undefined,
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

  const calculateGrade = (score: number, totalMarks: number): string => {
    const percentage = (score / totalMarks) * 100;
    if (percentage >= 90) return "A";
    if (percentage >= 80) return "B";
    if (percentage >= 70) return "C";
    if (percentage >= 60) return "D";
    return "E";
  };

  const handleSave = async () => {
    const changedEntries = gradeEntries
      .filter((entry) => entry.changed && entry.score !== null)
      .map((entry) => ({
        id: entry.id,
        assessment_id: assessment.id,
        student_id: entry.student_id,
        score: entry.score!,
        grade: entry.grade,
        remarks: entry.remarks,
      }));

    if (changedEntries.length === 0) return;

    setSaveStatus("saving");
    try {
      await bulkUpdateMutation.mutateAsync({ grades: changedEntries });
      setSaveStatus("saved");
      setGradeEntries((prev) => prev.map((entry) => ({ ...entry, changed: false })));
      setTimeout(() => setSaveStatus("idle"), 2000);
    } catch (error) {
      setSaveStatus("error");
      setTimeout(() => setSaveStatus("idle"), 3000);
    }
  };

  const changedCount = gradeEntries.filter((e) => e.changed).length;

  return (
    <Card>
      <CardHeader className="p-6 sm:p-5 md:p-6">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5 sm:gap-4 md:gap-3">
          <div className="flex-1 min-w-0">
            <CardTitle className="text-2xl sm:text-xl md:text-lg">Grade Entry Spreadsheet</CardTitle>
            <CardDescription className="text-lg sm:text-base md:text-sm mt-2 sm:mt-1">
              {assessment.name} - Total Marks: {assessment.total_marks}
              {assessment.passing_marks && ` | Pass: ${assessment.passing_marks}`}
            </CardDescription>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-2 w-full lg:w-auto">
            {changedCount > 0 && (
              <Badge variant="secondary" className="text-base sm:text-sm md:text-xs px-4 sm:px-3 md:px-2 py-2 sm:py-1.5 md:py-0.5 justify-center">
                <ErrorIcon className="mr-2 sm:mr-1 h-5 w-5 sm:h-4 sm:w-4 md:h-3 md:w-3" />
                {changedCount} unsaved
              </Badge>
            )}
            {saveStatus === "saved" && (
              <Badge variant="default" className="text-base sm:text-sm md:text-xs px-4 sm:px-3 md:px-2 py-2 sm:py-1.5 md:py-0.5 justify-center">
                <CheckCircleIcon className="mr-2 sm:mr-1 h-5 w-5 sm:h-4 sm:w-4 md:h-3 md:w-3" />
                Saved
              </Badge>
            )}
            <Button
              onClick={handleSave}
              disabled={changedCount === 0 || saveStatus === "saving"}
              className="min-h-[56px] sm:min-h-[48px] md:min-h-[40px] text-lg sm:text-base md:text-sm touch-manipulation"
            >
              {saveStatus === "saving" ? (
                <>
                  <CircularProgress className="mr-3 sm:mr-2 h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <SaveIcon className="mr-3 sm:mr-2 h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4" />
                  Save All
                </>
              )}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[600px]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50px]">#</TableHead>
                <TableHead>Admission No.</TableHead>
                <TableHead>Student Name</TableHead>
                <TableHead className="w-[120px]">Score</TableHead>
                <TableHead className="w-[80px]">Grade</TableHead>
                <TableHead className="w-[200px]">Remarks</TableHead>
                <TableHead className="w-[80px]">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {gradeEntries.map((entry, index) => (
                <TableRow key={entry.student_id} className={entry.changed ? "bg-yellow-50" : ""}>
                  <TableCell>{index + 1}</TableCell>
                  <TableCell className="font-mono text-sm">{entry.admission_number}</TableCell>
                  <TableCell className="font-medium">{entry.student_name}</TableCell>
                  <TableCell>
                    <Input
                      type="number"
                      min="0"
                      max={assessment.total_marks || undefined}
                      step="0.5"
                      value={entry.score ?? ""}
                      onChange={(e) => handleScoreChange(entry.student_id, e.target.value)}
                      className="w-full"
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
                      className="w-full"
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
