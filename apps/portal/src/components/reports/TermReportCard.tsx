import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import DownloadIcon from "@mui/icons-material/Download";
import PrintIcon from "@mui/icons-material/Print";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useStudentReport } from "@/hooks/useStudentReport";
import { Skeleton } from "@/components/ui/skeleton";
import { SubjectPerformance } from "@/types/common";
import { GRADE_RANGES } from "@/lib/constants/grades";
import { Box } from "@mui/material";
import { ErrorState } from "@/components/shared/ErrorState";

interface TermReportCardProps {
  studentId: string;
  termId?: string;
}

export function TermReportCard({ studentId, termId }: TermReportCardProps) {
  const { data: report, isLoading, error, refetch } = useStudentReport(studentId, termId);

  const handleDownload = () => {
    if (!report) return;

    const dataStr = JSON.stringify(report, null, 2);
    const dataBlob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `report_${
      report.student.name
    }_${new Date().toISOString()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  const _getGradeDetails = (percentage: number) => {
    const range = GRADE_RANGES.find(
      (r) => percentage >= r.min && percentage <= r.max
    );
    return range || { grade: "F", color: "destructive", label: "Fail" };
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton sx={{ height: 32, width: '33%' }} />
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {['s1', 's2', 's3', 's4'].map((id) => (
              <Skeleton key={id} sx={{ height: 80, width: '100%' }} />
            ))}
          </Box>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <ErrorState
          error={error}
          title="Report unavailable"
          message="Required student, grade, or attendance data could not be verified. Printing and download are disabled."
          retry={() => void refetch()}
        />
      </Card>
    );
  }

  if (!report) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No Report Available</CardTitle>
        </CardHeader>
        <CardContent>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Unable to generate report for this student.
          </Box>
        </CardContent>
      </Card>
    );
  }

  return (

    <Card>
      <CardHeader sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: { sm: 1 }, p: { md: 3 } }}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <CardTitle sx={{ fontSize: { md: '1.5rem' }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {report.student.name}
          </CardTitle>
          <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary', mt: { sm: 0.5 }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {report.term.name} • {report.student.class} • {report.student.admissionNumber}
          </Box>
        </Box>

        <Box sx={{ display: 'flex', gap: { sm: 1 }, width: { sm: 'auto' } }}>
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            sx={{ flex: { xs: 1, sm: 'initial' }, minHeight: { sm: '36px' } }}
          >
            <PrintIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: 1 }} />
            <Box component="span" sx={{ fontSize: { sm: '0.875rem' } }}>Print</Box>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownload}
            sx={{ flex: { xs: 1, sm: 'initial' }, minHeight: { sm: '36px' } }}
          >
            <DownloadIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: 1 }} />
            <Box component="span" sx={{ fontSize: { sm: '0.875rem' } }}>Download</Box>
          </Button>
        </Box>
      </CardHeader>

      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3, pt: 3 }}>
        {/* Attendance Section */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>Attendance</Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2 }}>
            <Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Sessions</Box>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{report.attendance.total}</Box>
            </Box>
            <Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Present</Box>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>
                {report.attendance.present}
              </Box>
            </Box>
            <Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Attendance Rate</Box>
              <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{report.attendance.rate}%</Box>
            </Box>
          </Box>
          <Badge
            variant={
              parseFloat(String(report.attendance.rate)) >= 90
                ? "default"
                : parseFloat(String(report.attendance.rate)) >= 75
                ? "secondary"
                : "destructive"
            }
          >
            {parseFloat(String(report.attendance.rate)) >= 90
              ? "Excellent"
              : parseFloat(String(report.attendance.rate)) >= 75
              ? "Good"
              : "Needs Improvement"}
          </Badge>
        </Box>

        {/* Academic Performance */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>Academic Performance</Box>
          <Box sx={{ mb: 2 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Overall Average</Box>
            <Box component="p" sx={{ fontSize: '1.875rem', fontWeight: 700, color: 'primary.main' }}>
              {report.academics.overallAverage}%
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {report.academics.subjectPerformance.map(
              (subject: SubjectPerformance) => (
                <Box
                  key={subject.subject}
                  sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}
                >
                  <Box sx={{ flex: 1 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>{subject.subject}</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {subject.total} assessments
                    </Box>
                  </Box>
                  <Box sx={{ textAlign: 'right' }}>
                    <Box component="p" sx={{ fontSize: '1.25rem', fontWeight: 700 }}>{subject.average}%</Box>
                    <Badge
                      variant={
                        parseFloat(String(subject.average)) >= 70
                          ? "default"
                          : parseFloat(String(subject.average)) >= 50
                          ? "secondary"
                          : "destructive"
                      }
                    >
                      {parseFloat(String(subject.average)) >= 70
                        ? "Excellent"
                        : parseFloat(String(subject.average)) >= 50
                        ? "Pass"
                        : "Fail"}
                    </Badge>
                  </Box>
                </Box>
              )
            )}
          </Box>
        </Box>

        {/* Report Footer */}
        <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider', fontSize: '0.875rem', color: 'text.secondary' }}>
          <p>Generated: {new Date(report.generatedAt).toLocaleString()}</p>
          <Box component="p" sx={{ mt: 1 }}>
            Total Assessments: {report.academics.totalAssessments}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
