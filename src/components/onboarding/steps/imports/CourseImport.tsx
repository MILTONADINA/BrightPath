import { useState, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { Analytics } from "@/lib/analytics";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Download, Upload, FileText, AlertCircle } from "lucide-react";

export function CourseImport({
  onComplete,
  correlationId,
}: {
  onComplete: () => void;
  correlationId: string;
}) {
  const [fileName, setFileName] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const downloadTemplate = () => {
    const csv = `code,name,program,department,credits,description
MATH101,Introduction to Algebra,Form 1,Mathematics,4,Basic algebraic concepts and operations
SCI101,General Science,Form 1,Science,4,Fundamental scientific principles`;

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "courses_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setFileName(file.name);
      toast({
        title: "File Selected",
        description: `${file.name} ready for import`,
      });
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Import Courses</CardTitle>
        <CardDescription>
          Upload a CSV file with course information
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Course import functionality will be available in a future update. For now, please add courses manually.
          </AlertDescription>
        </Alert>

        <div className="flex gap-2">
          <Button variant="outline" onClick={downloadTemplate}>
            <Download className="h-4 w-4 mr-2" />
            Download Template
          </Button>
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled
          >
            <Upload className="h-4 w-4 mr-2" />
            Upload CSV (Coming Soon)
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={handleFileUpload}
          />
        </div>

        {fileName && (
          <Alert>
            <FileText className="h-4 w-4" />
            <AlertDescription>Selected: {fileName}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
