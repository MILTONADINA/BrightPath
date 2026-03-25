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
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { downloadFile } from "@/lib/utils/download";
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
      // Use backend API for classes
      const response = await backendApi.get("/classes");
      return response.data || [];
    },
  });

  // Fetch students in the selected class
  const { data: enrollments } = useQuery({
    queryKey: ["class-enrollments", selectedClass],
    queryFn: async () => {
      if (!selectedClass) return [];
      const response = await backendApi.get("/enrollments", {
        params: { class_section_id: selectedClass, status: "active" },
      });
      return response.data || [];
    },
    enabled: !!selectedClass,
  });

  const handleGenerateReports = async () => {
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
          const { data, error } = await supabase.functions.invoke(
            "generate-report-card",
            {
              body: { studentId, termId: selectedTerm },
            }
          );

          if (error) throw error;

          // Create blob from HTML and trigger download
          const blob = new Blob([data], { type: "text/html" });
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
          )}-${selectedTerm}.html`;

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

      toast({
        title: "Report Cards Generated",
        description: `${successCount} report cards generated successfully${failCount > 0 ? `, ${failCount} failed` : ""
          }`,
      });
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
                <SelectItem value="term-1-2024">Term 1 2024</SelectItem>
                <SelectItem value="term-2-2024">Term 2 2024</SelectItem>
                <SelectItem value="term-3-2024">Term 3 2024</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            onClick={handleGenerateReports}
            disabled={generating || !selectedClass || !selectedTerm}
            sx={{ width: '100%' }}
          >
            {generating ? (
              <>
                <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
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

      <Card>
        <CardHeader>
          <CardTitle>Report Card Template</CardTitle>
          <CardDescription>Preview of the report card layout</CardDescription>
        </CardHeader>
        <CardContent>
          <Box className="bg-muted/30" sx={{ border: 1, borderColor: 'divider', borderRadius: '8px', p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box component="h3" sx={{ fontSize: '1.25rem', fontWeight: 700 }}>School Name</Box>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>Student Report Card - Term [X] 2024</Box>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2, fontSize: '0.875rem' }}>
              <div>
                <Box component="p" sx={{ color: 'text.secondary' }}>Student Name:</Box>
                <Box component="p" sx={{ fontWeight: 500 }}>[Student Name]</Box>
              </div>
              <div>
                <Box component="p" sx={{ color: 'text.secondary' }}>Admission No:</Box>
                <Box component="p" sx={{ fontWeight: 500 }}>[Number]</Box>
              </div>
              <div>
                <Box component="p" sx={{ color: 'text.secondary' }}>Class:</Box>
                <Box component="p" sx={{ fontWeight: 500 }}>[Class Section]</Box>
              </div>
              <div>
                <Box component="p" sx={{ color: 'text.secondary' }}>Term:</Box>
                <Box component="p" sx={{ fontWeight: 500 }}>[Term Name]</Box>
              </div>
            </Box>

            <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}>
              <Box component="h4" sx={{ fontWeight: 600, mb: 1 }}>Academic Performance</Box>
              <table sx={{ width: '100%', fontSize: '0.875rem' }}>
                <thead>
                  <tr sx={{ borderBottom: 1, borderColor: 'divider' }}>
                    <th sx={{ textAlign: 'left', py: 1 }}>Subject</th>
                    <th sx={{ textAlign: 'center' }}>Score</th>
                    <th sx={{ textAlign: 'center' }}>Grade</th>
                  </tr>
                </thead>
                <tbody>
                  <tr sx={{ borderBottom: 1, borderColor: 'divider' }}>
                    <td sx={{ py: 1 }}>Mathematics</td>
                    <td sx={{ textAlign: 'center' }}>85</td>
                    <td sx={{ textAlign: 'center' }}>A</td>
                  </tr>
                  <tr>
                    <td sx={{ py: 1 }}>Science</td>
                    <td sx={{ textAlign: 'center' }}>78</td>
                    <td sx={{ textAlign: 'center' }}>B+</td>
                  </tr>
                </tbody>
              </table>
            </Box>

            <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Attendance:</Box>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>95% (19/20 days)</Box>
              </div>
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Teacher Comments:
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem', fontStyle: 'italic' }}>[Teacher remarks]</Box>
              </div>
              <div>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Principal Signature:
                </Box>
                <Box component="p" sx={{ fontSize: '0.875rem' }}>_________________</Box>
              </div>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
