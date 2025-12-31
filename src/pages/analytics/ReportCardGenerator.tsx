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
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { backendApi } from "@/lib/backend-api";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { downloadFile } from "@/lib/utils/download";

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

      const { data, error } = await supabase
        .from("student_enrollments")
        .select(
          `
          student_id,
          students!inner(
            id,
            admission_number,
            profiles!inner(full_name)
          )
        `
        )
        .eq("class_section_id", selectedClass)
        .eq("status", "active");

      if (error) throw error;
      return data || [];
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
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Report Card Generator</h1>
        <p className="text-muted-foreground">
          Generate and download PDF report cards for students
        </p>
      </div>

      <Alert>
        <DescriptionIcon className="h-4 w-4" />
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
        <CardContent className="space-y-4">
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
            className="w-full"
          >
            {generating ? (
              <>
                <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
                Generating Report Cards...
              </>
            ) : (
              <>
                <DescriptionIcon className="mr-2 h-4 w-4" />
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
          <div className="border rounded-lg p-6 space-y-4 bg-muted/30">
            <div className="text-center space-y-2">
              <h3 className="text-xl font-bold">School Name</h3>
              <p className="text-sm">Student Report Card - Term [X] 2024</p>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Student Name:</p>
                <p className="font-medium">[Student Name]</p>
              </div>
              <div>
                <p className="text-muted-foreground">Admission No:</p>
                <p className="font-medium">[Number]</p>
              </div>
              <div>
                <p className="text-muted-foreground">Class:</p>
                <p className="font-medium">[Class Section]</p>
              </div>
              <div>
                <p className="text-muted-foreground">Term:</p>
                <p className="font-medium">[Term Name]</p>
              </div>
            </div>

            <div className="border-t pt-4">
              <h4 className="font-semibold mb-2">Academic Performance</h4>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2">Subject</th>
                    <th className="text-center">Score</th>
                    <th className="text-center">Grade</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b">
                    <td className="py-2">Mathematics</td>
                    <td className="text-center">85</td>
                    <td className="text-center">A</td>
                  </tr>
                  <tr>
                    <td className="py-2">Science</td>
                    <td className="text-center">78</td>
                    <td className="text-center">B+</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="border-t pt-4 space-y-2">
              <div>
                <p className="text-sm text-muted-foreground">Attendance:</p>
                <p className="text-sm">95% (19/20 days)</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">
                  Teacher Comments:
                </p>
                <p className="text-sm italic">[Teacher remarks]</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">
                  Principal Signature:
                </p>
                <p className="text-sm">_________________</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
