import { useState } from "react";
import Box from "@mui/material/Box";
import DescriptionIcon from "@mui/icons-material/Description";
import DownloadIcon from "@mui/icons-material/Download";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import PeopleIcon from "@mui/icons-material/People";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { backendApi } from "@/lib/api/backendApi";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { exportToExcel } from "@/lib/excel-utils";
import { buildClassPerformanceExportRows } from "./classReportExport";
import { ReportDatasetState } from "./ReportDatasetState";

interface ClassSection {
  id: string;
  name: string;
}

interface AcademicYear {
  id: string;
  name: string;
}

export function ClassReportCard() {
  const { profile } = useAuth();
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedTerm, setSelectedTerm] = useState("");

  // Fetch class sections via backendApi
  const classesQuery = useQuery<ClassSection[]>({
    queryKey: ["class-sections", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      const { data } = await backendApi.get("/exams/completeness/class-sections", {
        params: { school_id: profile.school_id },
      });
      return (data || []) as ClassSection[];
    },
    enabled: !!profile?.school_id,
  });
  const classes = classesQuery.data || [];

  // Fetch academic years via backendApi
  const termsQuery = useQuery<AcademicYear[]>({
    queryKey: ["academic-years", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      const { data } = await backendApi.get("/settings/academic-years", {
        params: { school_id: profile.school_id },
      });
      return (data || []) as AcademicYear[];
    },
    enabled: !!profile?.school_id,
  });
  const terms = termsQuery.data || [];

  // Fetch class performance data via Edge Function
  const performanceQuery = useQuery({
    queryKey: ["class-performance", selectedClass, selectedTerm],
    queryFn: async () => {
      if (!selectedClass || !selectedTerm) return null;

      const { data: result, error: fnError } = await supabase.functions.invoke(
        "get-class-performance",
        {
          body: {
            class_section_id: selectedClass,
            academic_year_id: selectedTerm,
            school_id: profile?.school_id,
          },
        }
      );

      if (fnError) throw fnError;
      return result?.data || result;
    },
    enabled: !!selectedClass && !!selectedTerm,
  });
  const performanceData = performanceQuery.data;
  const isLoading = performanceQuery.isLoading;

  const handleExport = async () => {
    if (!performanceData || !performanceData.grades) {
      toast.error("No data to export");
      return;
    }

    try {
      const exportData = buildClassPerformanceExportRows(performanceData);

      await exportToExcel(
        exportData,
        `class_performance_${Date.now()}`,
        "Class Performance"
      );
      toast.success("Report exported successfully");
    } catch {
      toast.error("Failed to export report");
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Card>
        <CardHeader>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PeopleIcon sx={{ height: 20, width: 20 }} />
            Class Performance Report
          </CardTitle>
          <CardDescription>
            View aggregated performance data for entire classes
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="class">Class Section</Label>
              <Select
                value={selectedClass}
                onValueChange={setSelectedClass}
                disabled={classesQuery.isLoading || Boolean(classesQuery.error) || classes.length === 0}
              >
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
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="term">Academic Year / Term</Label>
              <Select
                value={selectedTerm}
                onValueChange={setSelectedTerm}
                disabled={termsQuery.isLoading || Boolean(termsQuery.error) || terms.length === 0}
              >
                <SelectTrigger id="term">
                  <SelectValue placeholder="Select term" />
                </SelectTrigger>
                <SelectContent>
                  {terms?.map((term) => (
                    <SelectItem key={term.id} value={term.id}>
                      {term.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>
          </Box>

          <ReportDatasetState
            isLoading={classesQuery.isLoading || termsQuery.isLoading}
            error={classesQuery.error || termsQuery.error}
            isEmpty={
              classesQuery.isSuccess && termsQuery.isSuccess &&
              (classes.length === 0 || terms.length === 0)
            }
            loadingLabel="Loading report selectors…"
            errorTitle={classesQuery.error ? "Class sections unavailable" : "Academic years unavailable"}
            errorMessage={classesQuery.error
              ? "Classes could not be loaded for this report."
              : "Academic years could not be loaded for this report."}
            emptyMessage={classes.length === 0
              ? "No class sections are available for class reports."
              : "No academic years are available for class reports."}
            onRetry={() => {
              void (classesQuery.error ? classesQuery.refetch() : termsQuery.refetch());
            }}
          />

          {selectedClass && selectedTerm && (
            <>
              <ReportDatasetState
                isLoading={performanceQuery.isLoading}
                error={performanceQuery.error}
                isEmpty={performanceQuery.isSuccess && !performanceData}
                loadingLabel="Loading class performance…"
                errorTitle="Class performance unavailable"
                errorMessage="Performance data could not be loaded. Retry before exporting."
                emptyMessage="No performance data is available for the selected class and term."
                onRetry={() => { void performanceQuery.refetch(); }}
              />
              <Button
                onClick={handleExport}
                disabled={isLoading || Boolean(performanceQuery.error) || !performanceData}
                title={performanceQuery.error ? "Class performance unavailable; retry before exporting" : undefined}
              >
                <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Export Report
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {performanceData && !performanceQuery.error && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' } }}>
          <Card>
            <CardHeader sx={{ pb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                  Average Score
                </CardTitle>
                <TrendingUpIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              </Box>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {performanceData.avgScore}%
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                Across {performanceData.totalStudents} students
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader sx={{ pb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Pass Rate</CardTitle>
                <EmojiEventsIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              </Box>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {performanceData.passRate}%
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                Students scoring 50% or above
              </Box>
            </CardContent>
          </Card>

          <Card>
            <CardHeader sx={{ pb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                  Score Range
                </CardTitle>
                <DescriptionIcon sx={{ height: 16, width: 16, color: 'text.secondary' }} />
              </Box>
            </CardHeader>
            <CardContent>
              <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>
                {performanceData.lowestScore} - {performanceData.highestScore}
              </Box>
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5 }}>
                Lowest to highest
              </Box>
            </CardContent>
          </Card>
        </Box>
      )}
    </Box>
  );
}
