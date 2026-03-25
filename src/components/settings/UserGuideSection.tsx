import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import DownloadIcon from "@mui/icons-material/Download";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/useToast";
import { invokeEdgeFunction } from "@/lib/services/edgeFunctionService";
import { Box } from "@mui/material";

export function UserGuideSection() {
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  const handleDownloadGuide = async () => {
    setIsGenerating(true);

    try {
      const data = await invokeEdgeFunction<Blob | ArrayBuffer>("generate-user-guide");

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
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <MenuBookIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
          <CardTitle>User Guide</CardTitle>
        </Box>
        <CardDescription>
          Download a comprehensive PDF guide for using School Hub, customized with your school's branding
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ borderRadius: 2, border: 1, borderColor: 'divider', p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Box component="h4" sx={{ fontWeight: 500 }}>What's Included:</Box>
          <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
            <li>• Getting Started - Navigation and dashboard overview</li>
            <li>• Student Management - Adding and managing student data</li>
            <li>• Timetable & Scheduling - Creating and exporting timetables</li>
            <li>• Grades & Exams - Assessment workflows and reporting</li>
            <li>• Fee Management - Invoicing and payment tracking</li>
            <li>• Attendance Tracking - Daily attendance and reporting</li>
            <li>• Communication - Messaging students, parents, and staff</li>
            <li>• Analytics & Reports - Performance insights and exports</li>
          </Box>
        </Box>

        {/* TODO: dark:bg-blue-950 dark:border-blue-800 dark:text-blue-* - dark mode Tailwind classes, use MUI theme.palette when dark theme is configured */}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 2, bgcolor: 'primary.light', borderRadius: 2, border: 1, borderColor: 'divider' }}>
          <MenuBookIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
          <Box sx={{ flex: 1 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500, color: 'primary.main' }}>
              Personalized for Your School
            </Box>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'primary.main' }}>
              Guide includes your school name and is generated fresh with the latest features
            </Box>
          </Box>
        </Box>

        <Button
          onClick={handleDownloadGuide}
          disabled={isGenerating}
          sx={{ width: '100%' }}
          size="lg"
        >
          {isGenerating ? (
            <>
              <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
              Generating Guide...
            </>
          ) : (
            <>
              <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
              Download PDF User Guide
            </>
          )}
        </Button>

        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', textAlign: 'center' }}>
          The guide is generated dynamically and includes up-to-date instructions for all features
        </Box>
      </CardContent>
    </Card>
  );
}
