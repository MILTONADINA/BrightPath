import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { FileText, Download, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function ReportCardGenerator() {
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedTerm, setSelectedTerm] = useState("");
  const [generating, setGenerating] = useState(false);
  const { toast } = useToast();

  const handleGenerateReports = async () => {
    if (!selectedClass || !selectedTerm) {
      toast({
        title: "Missing Information",
        description: "Please select both class and term",
        variant: "destructive",
      });
      return;
    }

    setGenerating(true);

    try {
      // Simulate PDF generation
      await new Promise((resolve) => setTimeout(resolve, 3000));

      toast({
        title: "Report Cards Generated",
        description: "45 report cards have been generated successfully",
      });

      // Simulate download
      const link = document.createElement("a");
      link.href = "#";
      link.download = `report-cards-${selectedClass}-${selectedTerm}.zip`;
      link.click();
    } catch (error) {
      toast({
        title: "Generation Failed",
        description: error instanceof Error ? error.message : "Failed to generate report cards",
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
        <FileText className="h-4 w-4" />
        <AlertDescription>
          Report cards include grades, attendance, conduct, teacher comments, and principal signature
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
                <SelectItem value="form-4a">Form 4A</SelectItem>
                <SelectItem value="form-4b">Form 4B</SelectItem>
                <SelectItem value="form-3a">Form 3A</SelectItem>
                <SelectItem value="form-3b">Form 3B</SelectItem>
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
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Generating Report Cards...
              </>
            ) : (
              <>
                <FileText className="mr-2 h-4 w-4" />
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
                <p className="text-sm text-muted-foreground">Teacher Comments:</p>
                <p className="text-sm italic">[Teacher remarks]</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Principal Signature:</p>
                <p className="text-sm">_________________</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
