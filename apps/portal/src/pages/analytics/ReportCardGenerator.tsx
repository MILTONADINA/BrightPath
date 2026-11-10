import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import {
  Card,
  CardContent,
  CardDescription,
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
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/useToast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { backendApi } from "@/lib/backend-api";
import { fetchClassEnrollmentsWithDetails } from "@/lib/api/enrollments/core";
import { generateReportCard as fetchReportCardPdf } from "@/lib/api/grades/core";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { downloadFile } from "@/lib/utils/download";
import { ReportCardTemplatePreview } from "./ReportCardTemplatePreview";
import Box from "@mui/material/Box";

export default function ReportCardGenerator() {
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedTerm, setSelectedTerm] = useState("");
  const [generating, setGenerating] = useState(false);
  const { toast } = useToast();

  useAuth();

  // Fetch classes
  const { data: classes } = useQuery({
    queryKey: ["classes"],
    queryFn: async () => {
      // GET /classes returns a paginated envelope { data:[...], meta }; after the
      // client interceptor unwraps {success,data} it's still { data, meta } — an
      // object, not an array. Unwrap data.data (mirrors useAcademicData) so the
      // render's classes.map doesn't crash the page. See sweep-37 HIGH.
      const { data } = await backendApi.get<
        Array<{ id: string; name: string }> | { data?: Array<{ id: string; name: string }> }
      >("/classes");
      return Array.isArray(data) ? data : (data?.data ?? []);
    },
  });

  // Fetch real tenant terms (replaces hardcoded placeholder term ids)
  const { data: terms } = useQuery({
    queryKey: ["academic-terms"],
    queryFn: async () => {
      const response = await backendApi.get<{ data: Array<{ id: string; name: string }> }>("/academic/terms");
      return (response.data?.data || []) as Array<{ id: string; name: string }>;
    },
  });

  // Fetch students in the selected class
  const { data: enrollments } = useQuery({
    queryKey: ["class-enrollments", selectedClass],
    queryFn: async () => {
      if (!selectedClass) return [];
      // Walks the paginating /enrollments endpoint to exhaustion (the legacy
      // /enrollments/class/:id/detailed route capped at 100 rows with no
      // completeness metadata, so a large class lost report cards silently) and
      // supplies students.profiles.full_name for the filename.
      return fetchClassEnrollmentsWithDetails(selectedClass, "", "active");
    },
    enabled: !!selectedClass,
  });

  const handleGenerateReports = async () => {
    if (!CLIENT_ROW_EXPORT_ADMITTED) return;
    if (!selectedClass || !selectedTerm) {
      toast({
        title: "Missing Information",
        description: "Please select both class and term",
        variant: "destructive",
      });
      return;
    }

    if (!enrollments || enrollments.length === 0) {
      toast({
        title: "No Students",
        description: "No active students found in the selected class",
        variant: "destructive",
      });
      return;
    }

    setGenerating(true);

    try {
      // Generate report cards for all students in the class
      const studentIds = enrollments
        .map((e: { student_id?: string }) => e.student_id)
        .filter((id): id is string => !!id);

      let successCount = 0;
      let failCount = 0;

      // Generate report cards one by one (could be optimized with batch processing)
      for (const studentId of studentIds) {
        try {
          // The validated NestJS resource performs authorization and renders
          // the canonical PDF. The browser neither invokes an Edge Function
          // nor treats server-supplied HTML as an executable document.
          const blob = await fetchReportCardPdf(studentId, selectedTerm);
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;

          // Get student name from enrollment data
          const enrollment = enrollments.find(
            (e: { student_id?: string }) => e.student_id === studentId
          );
          const studentName =
            (enrollment as { students?: { profiles?: { full_name?: string } } })
              ?.students?.profiles?.full_name || studentId;
          const fileName = `report-card-${studentName.replace(
            /\s+/g,
            "-"
          )}-${selectedTerm}.pdf`;

          downloadFile(url, fileName);
          window.URL.revokeObjectURL(url);

          successCount++;

          // Small delay between downloads to avoid browser blocking
          await new Promise((resolve) => setTimeout(resolve, 500));
        } catch (error) {
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.error(
            `Error generating report for student ${studentId}:`,
            error
          );
          failCount++;
        }
      }

      if (successCount === 0) {
        toast({
          title: "Generation Failed",
          description: `No report cards could be generated${failCount > 0 ? ` (${failCount} failed)` : ""
            }`,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Report Cards Generated",
          description: `${successCount} report cards generated successfully${failCount > 0 ? `, ${failCount} failed` : ""
            }`,
        });
      }
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error generating report cards:", error);
      toast({
        title: "Generation Failed",
        description:
          error instanceof Error
            ? error.message
            : "Failed to generate report cards",
        variant: "destructive",
      });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Report Card Generator</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Generate and download PDF report cards for students
        </Box>
      </div>

      <Alert>
        <DescriptionIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>
          Report cards include grades, attendance, conduct, teacher comments,
          and principal signature
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>Generate Report Cards</CardTitle>
          <CardDescription>
            Select class and term to generate bulk report cards
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div>
            <Label htmlFor="class">Class Section</Label>
            <Select value={selectedClass} onValueChange={setSelectedClass}>
              <SelectTrigger id="class">
                <SelectValue placeholder="Select class" />
              </SelectTrigger>
              <SelectContent>
                {classes?.map((cls) => (
                  <SelectItem key={cls.id} value={cls.id}>
                    {cls.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="term">Term</Label>
            <Select value={selectedTerm} onValueChange={setSelectedTerm}>
              <SelectTrigger id="term">
                <SelectValue placeholder="Select term" />
              </SelectTrigger>
              <SelectContent>
                {terms?.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            onClick={() => { void handleGenerateReports(); }}
            disabled={generating || !selectedClass || !selectedTerm}
            sx={{ width: '100%' }}
          >
            {generating ? (
              <>
                <CircularProgress size={16} sx={{ mr: 1 }} />
                Generating Report Cards...
              </>
            ) : (
              <>
                <DescriptionIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Generate Report Cards
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      <ReportCardTemplatePreview />
    </Box>
  );
}
