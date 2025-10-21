import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Upload, Download, FileText, CheckCircle, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { parseCSV, bulkImportStudents, bulkImportStaff } from "@/lib/csvParser";
import { ScrollArea } from "@/components/ui/scroll-area";

type EntityType = "students" | "staff";

interface LocalImportResult {
  success: number;
  failed: number;
  errors: string[];
}

export function CSVImportWizard() {
  const [entityType, setEntityType] = useState<EntityType>("students");
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<LocalImportResult | null>(null);
  const { toast } = useToast();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setResult(null);
    }
  };

  const handleImport = async () => {
    if (!file) {
      toast({
        title: "No file selected",
        description: "Please select a CSV file to import",
        variant: "destructive",
      });
      return;
    }

    setImporting(true);
    setProgress(0);
    setResult(null);

    try {
      // Parse CSV
      const data = await parseCSV(file);
      
      if (data.length === 0) {
        throw new Error("No data found in CSV file");
      }

      // Import based on entity type
      let importResult;
      
      if (entityType === "students") {
        importResult = await bulkImportStudents(data, (prog, current, total) => {
          setProgress(prog);
        });
      } else if (entityType === "staff") {
        importResult = await bulkImportStaff(data, (prog, current, total) => {
          setProgress(prog);
        });
      } else {
        throw new Error(`Bulk import not yet implemented for ${entityType}`);
      }

      // Format errors for display
      const formattedErrors = importResult.errors.map(err => 
        `Row ${err.row}: ${err.error} (${JSON.stringify(err.data)})`
      );

      setResult({
        success: importResult.success,
        failed: importResult.failed,
        errors: formattedErrors,
      });

      if (importResult.success > 0) {
        toast({
          title: importResult.failed > 0 ? "Import Complete (with errors)" : "Import Complete",
          description: `Imported ${importResult.success} ${entityType}${importResult.failed > 0 ? `, ${importResult.failed} failed` : ''}`,
        });
      } else {
        toast({
          title: "Import Failed",
          description: formattedErrors[0] || "No records imported.",
          variant: "destructive",
        });
      }

    } catch (error) {
      toast({
        title: "Import Failed",
        description: error instanceof Error ? error.message : "An error occurred during import",
        variant: "destructive",
      });
      setResult({
        success: 0,
        failed: 0,
        errors: [error instanceof Error ? error.message : "Unknown error"],
      });

    } finally {
      setImporting(false);
      setProgress(100);
    }
  };

  const downloadTemplate = () => {
    const templates = {
      students: "full_name,email,phone,date_of_birth,gender,admission_number,admission_date,guardian_name,guardian_phone,guardian_email,guardian_relationship,medical_info\nJohn Doe,john@example.com,+254712345678,2010-01-15,male,STU-2025-001,2025-01-17,Jane Doe,+254723456789,jane@example.com,Mother,No known allergies",
      staff: "full_name,role,email,phone,department_name,username\nJohn Smith,teacher,john.smith@school.com,+254712345678,Mathematics,john.smith",
    };

    const content = templates[entityType];
    const blob = new Blob([content], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${entityType}_template.csv`;
    a.click();
    
    toast({
      title: "Template Downloaded",
      description: `${entityType} CSV template has been downloaded`,
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>CSV Import Wizard</CardTitle>
          <CardDescription>
            Import data in bulk from CSV files with validation and error handling
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="entity-type">Entity Type</Label>
            <Select value={entityType} onValueChange={(value) => setEntityType(value as EntityType)}>
              <SelectTrigger id="entity-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="students">Students</SelectItem>
                <SelectItem value="staff">Staff</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label htmlFor="csv-file">CSV File</Label>
            <Input
              id="csv-file"
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              disabled={importing}
            />
            {file && (
              <p className="text-sm text-muted-foreground mt-1">
                Selected: {file.name} ({(file.size / 1024).toFixed(2)} KB)
              </p>
            )}
          </div>

          {importing && (
            <div className="space-y-2">
              <Label>Import Progress</Label>
              <Progress value={progress} />
              <p className="text-sm text-muted-foreground">{progress}% complete</p>
            </div>
          )}

          {result && (
            <Alert>
              <AlertDescription>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-success" />
                    <span className="font-medium">{result.success} records imported successfully</span>
                  </div>
                  {result.failed > 0 && (
                    <>
                      <div className="flex items-center gap-2">
                        <XCircle className="h-4 w-4 text-destructive" />
                        <span className="font-medium">{result.failed} records failed</span>
                      </div>
                      <ScrollArea className="h-32 w-full rounded border p-2 mt-2">
                        <div className="space-y-1">
                          {result.errors.map((error, i) => (
                            <p key={i} className="text-xs text-muted-foreground font-mono">{error}</p>
                          ))}
                        </div>
                      </ScrollArea>
                    </>
                  )}
                </div>
              </AlertDescription>
            </Alert>
          )}

          <div className="flex gap-2">
            <Button onClick={handleImport} disabled={!file || importing}>
              <Upload className="mr-2 h-4 w-4" />
              Import CSV
            </Button>
            <Button variant="outline" onClick={downloadTemplate}>
              <Download className="mr-2 h-4 w-4" />
              Download Template
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
