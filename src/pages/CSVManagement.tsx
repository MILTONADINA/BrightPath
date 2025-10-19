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
    <div className="space-y-8 sm:space-y-6">
      <div>
        <h1 className="text-5xl sm:text-3xl font-bold">CSV Import/Export</h1>
        <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">
          Bulk import and export data using CSV files
        </p>
      </div>

      <Tabs defaultValue="import">
        <TabsList>
          <TabsTrigger value="import" className="touch-manipulation">Import</TabsTrigger>
          <TabsTrigger value="export" className="touch-manipulation">Export</TabsTrigger>
        </TabsList>

        <TabsContent value="import">
          <CSVImportWizard />
        </TabsContent>

        <TabsContent value="export">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-3 sm:gap-2">
                <FileSpreadsheet className="h-8 w-8 sm:h-5 sm:w-5" />
                Export Data
              </CardTitle>
              <CardDescription>
                Download your data in Excel format for external analysis
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6 sm:space-y-4">
              <div className="grid gap-4 sm:gap-3">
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
