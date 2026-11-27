import { useState } from 'react';
import Box from '@mui/material/Box';
import DownloadIcon from '@mui/icons-material/Download';
import PeopleIcon from '@mui/icons-material/People';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backendApi';
import {
  ClassPerformanceData,
  fetchClassPerformanceReport,
} from '@/lib/api/report-datasets';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { exportToExcel } from '@/lib/excel-utils';
import { officialReportExportSource } from '@/lib/cohort-exports/client-export-gate';
import { buildClassPerformanceExportRows } from './classReportExport';
import { ClassPerformanceSummary } from './ClassPerformanceSummary';
import { ReportDatasetState } from './ReportDatasetState';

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
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedTerm, setSelectedTerm] = useState('');

  // Fetch class sections via backendApi
  const classesQuery = useQuery<ClassSection[]>({
    queryKey: ['class-sections', profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      const { data } = await backendApi.get(
        '/exams/completeness/class-sections',
        {
          params: { school_id: profile.school_id },
        },
      );
      return (data || []) as ClassSection[];
    },
    enabled: !!profile?.school_id,
  });
  const classes = classesQuery.data || [];

  // Fetch academic years via backendApi
  const termsQuery = useQuery<AcademicYear[]>({
    queryKey: ['academic-years', profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];
      const { data } = await backendApi.get('/settings/academic-years', {
        params: { school_id: profile.school_id },
      });
      return (data || []) as AcademicYear[];
    },
    enabled: !!profile?.school_id,
  });
  const terms = termsQuery.data || [];

  const performanceQuery = useQuery<ClassPerformanceData | null>({
    queryKey: [
      'class-performance',
      profile?.tenant_id,
      selectedClass,
      selectedTerm,
    ],
    queryFn: async () => {
      if (!selectedClass || !selectedTerm) return null;
      return fetchClassPerformanceReport({
        classSectionId: selectedClass,
        academicYearId: selectedTerm,
      });
    },
    enabled: !!profile?.tenant_id && !!selectedClass && !!selectedTerm,
  });
  const performanceData = performanceQuery.data;
  const isLoading = performanceQuery.isLoading;

  const handleExport = async () => {
    if (!performanceData || !performanceData.grades) {
      toast.error('No data to export');
      return;
    }

    try {
      const exportData = buildClassPerformanceExportRows(performanceData);

      // FR-008/FR-009: an official report is never generated in the browser when the
      // cohort-export flag is ON; the gate refuses and no file is built (false).
      const built = await exportToExcel(
        exportData,
        `class_performance_${Date.now()}`,
        'Class Performance',
        officialReportExportSource('Class performance report'),
      );
      if (built !== false) toast.success('Report exported successfully');
    } catch {
      toast.error('Failed to export report');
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
        <CardContent
          sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}
        >
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: 2,
            }}
          >
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="class">Class Section</Label>
              <Select
                value={selectedClass}
                onValueChange={setSelectedClass}
                disabled={
                  classesQuery.isLoading ||
                  Boolean(classesQuery.error) ||
                  classes.length === 0
                }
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
                disabled={
                  termsQuery.isLoading ||
                  Boolean(termsQuery.error) ||
                  terms.length === 0
                }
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
              classesQuery.isSuccess &&
              termsQuery.isSuccess &&
              (classes.length === 0 || terms.length === 0)
            }
            loadingLabel="Loading report selectors…"
            errorTitle={
              classesQuery.error
                ? 'Class sections unavailable'
                : 'Academic years unavailable'
            }
            errorMessage={
              classesQuery.error
                ? 'Classes could not be loaded for this report.'
                : 'Academic years could not be loaded for this report.'
            }
            emptyMessage={
              classes.length === 0
                ? 'No class sections are available for class reports.'
                : 'No academic years are available for class reports.'
            }
            onRetry={() => {
              void (classesQuery.error
                ? classesQuery.refetch()
                : termsQuery.refetch());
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
                onRetry={() => {
                  void performanceQuery.refetch();
                }}
              />
              <Button
                onClick={() => { void handleExport(); }}
                disabled={
                  isLoading ||
                  Boolean(performanceQuery.error) ||
                  !performanceData
                }
                title={
                  performanceQuery.error
                    ? 'Class performance unavailable; retry before exporting'
                    : undefined
                }
              >
                <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Export Report
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {performanceData && !performanceQuery.error && (
        <ClassPerformanceSummary performance={performanceData} />
      )}
    </Box>
  );
}
