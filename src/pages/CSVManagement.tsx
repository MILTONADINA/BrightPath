import { CSVImportWizard } from "@/components/csv/CSVImportWizard";
import { CSVExportButton } from "@/components/csv/CSVExportButton";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileSpreadsheet } from "lucide-react";

export default function CSVManagement() {
  // Mock export data
  const mockStudentData = [
    { name: "John Doe", email: "john@example.com", admission_number: "2024001" },
    { name: "Jane Smith", email: "jane@example.com", admission_number: "2024002" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">CSV Import/Export</h1>
        <p className="text-muted-foreground">
          Bulk import and export data using CSV files
        </p>
      </div>

      <Tabs defaultValue="import">
        <TabsList>
          <TabsTrigger value="import">Import</TabsTrigger>
          <TabsTrigger value="export">Export</TabsTrigger>
        </TabsList>

        <TabsContent value="import">
          <CSVImportWizard />
        </TabsContent>

        <TabsContent value="export">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileSpreadsheet className="h-5 w-5" />
                Export Data
              </CardTitle>
              <CardDescription>
                Download your data in Excel format for external analysis
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3">
                <CSVExportButton
                  data={mockStudentData}
                  filename="students_export"
                  entityType="Students"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
