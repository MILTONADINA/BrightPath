import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import DownloadIcon from "@mui/icons-material/Download";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

export function UserGuideSection() {
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  const handleDownloadGuide = async () => {
    setIsGenerating(true);

    try {
      const { data, error } = await supabase.functions.invoke("generate-user-guide", {
        method: "POST",
      });

      if (error) throw error;

      // The response should be the PDF blob
      if (data) {
        // Create download link
        const blob = new Blob([data], { type: "application/pdf" });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `School_Hub_User_Guide_${new Date().toISOString().split("T")[0]}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);

        toast({
          title: "Guide Downloaded",
          description: "Your personalized user guide has been downloaded successfully",
        });
      }
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error downloading guide:", error);
      toast({
        title: "Download Failed",
        description: error instanceof Error ? error.message : "Failed to generate user guide",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <MenuBookIcon className="h-5 w-5 text-primary" />
          <CardTitle>User Guide</CardTitle>
        </div>
        <CardDescription>
          Download a comprehensive PDF guide for using School Hub, customized with your school's branding
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-lg border p-4 space-y-3">
          <h4 className="font-medium">What's Included:</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li>• Getting Started - Navigation and dashboard overview</li>
            <li>• Student Management - Adding and managing student data</li>
            <li>• Timetable & Scheduling - Creating and exporting timetables</li>
            <li>• Grades & Exams - Assessment workflows and reporting</li>
            <li>• Fee Management - Invoicing and payment tracking</li>
            <li>• Attendance Tracking - Daily attendance and reporting</li>
            <li>• Communication - Messaging students, parents, and staff</li>
            <li>• Analytics & Reports - Performance insights and exports</li>
          </ul>
        </div>

        <div className="flex items-center gap-3 p-4 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
          <MenuBookIcon className="h-8 w-8 text-blue-600 dark:text-blue-400" />
          <div className="flex-1">
            <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
              Personalized for Your School
            </p>
            <p className="text-xs text-blue-700 dark:text-blue-300">
              Guide includes your school name and is generated fresh with the latest features
            </p>
          </div>
        </div>

        <Button
          onClick={handleDownloadGuide}
          disabled={isGenerating}
          className="w-full"
          size="lg"
        >
          {isGenerating ? (
            <>
              <CircularProgress className="mr-2 h-4 w-4 animate-spin" />
              Generating Guide...
            </>
          ) : (
            <>
              <DownloadIcon className="mr-2 h-4 w-4" />
              Download PDF User Guide
            </>
          )}
        </Button>

        <p className="text-xs text-muted-foreground text-center">
          The guide is generated dynamically and includes up-to-date instructions for all features
        </p>
      </CardContent>
    </Card>
  );
}
