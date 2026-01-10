import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import DownloadIcon from "@mui/icons-material/Download";
import PrintIcon from "@mui/icons-material/Print";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useStudentReport } from "@/hooks/useStudentReport";
import { Skeleton } from "@/components/ui/skeleton";
import { SubjectPerformance } from "@/types/common";
import { GRADE_RANGES } from "@/lib/constants/grades";

interface TermReportCardProps {
  studentId: string;
  termId?: string;
}

export function TermReportCard({ studentId, termId }: TermReportCardProps) {
  const { data: report, isLoading } = useStudentReport(studentId, termId);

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

  const getGradeDetails = (percentage: number) => {
    const range = GRADE_RANGES.find(
      (r) => percentage >= r.min && percentage <= r.max
    );
    return range || { grade: "F", color: "destructive", label: "Fail" };
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-8 w-1/3" />
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {['s1', 's2', 's3', 's4'].map((id) => (
              <Skeleton key={id} className="h-20 w-full" />
            ))}
          </div>
        </CardContent>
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
          <p className="text-muted-foreground">
            Unable to generate report for this student.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="print:shadow-none">
      <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between print:border-b gap-4 sm:gap-2 p-6 sm:p-5 md:p-6">
        <div className="flex-1 min-w-0">
          <CardTitle className="text-3xl sm:text-2xl md:text-2xl truncate">
            {report.student.name}
          </CardTitle>
          <p className="text-base sm:text-sm md:text-sm text-muted-foreground mt-2 sm:mt-1 truncate">
            {report.student.class} • {report.student.admissionNumber}
          </p>
        </div>
        <div className="flex gap-3 sm:gap-2 print:hidden w-full sm:w-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrint}
            className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[36px] touch-manipulation"
          >
            <PrintIcon className="h-5 w-5 sm:h-4 sm:w-4 mr-2" />
            <span className="text-base sm:text-sm">Print</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownload}
            className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-[36px] touch-manipulation"
          >
            <DownloadIcon className="h-5 w-5 sm:h-4 sm:w-4 mr-2" />
            <span className="text-base sm:text-sm">Download</span>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-6 pt-6">
        {/* Attendance Section */}
        <div className="space-y-2">
          <h3 className="font-semibold text-lg">Attendance</h3>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Total Sessions</p>
              <p className="text-2xl font-bold">{report.attendance.total}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Present</p>
              <p className="text-2xl font-bold text-success">
                {report.attendance.present}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Attendance Rate</p>
              <p className="text-2xl font-bold">{report.attendance.rate}%</p>
            </div>
          </div>
          <Badge
            variant={
              parseFloat(report.attendance.rate) >= 90
                ? "default"
                : parseFloat(report.attendance.rate) >= 75
                ? "secondary"
                : "destructive"
            }
          >
            {parseFloat(report.attendance.rate) >= 90
              ? "Excellent"
              : parseFloat(report.attendance.rate) >= 75
              ? "Good"
              : "Needs Improvement"}
          </Badge>
        </div>

        {/* Academic Performance */}
        <div className="space-y-2">
          <h3 className="font-semibold text-lg">Academic Performance</h3>
          <div className="mb-4">
            <p className="text-sm text-muted-foreground">Overall Average</p>
            <p className="text-3xl font-bold text-primary">
              {report.academics.overallAverage}%
            </p>
          </div>

          <div className="space-y-3">
            {report.academics.subjectPerformance.map(
              (subject: SubjectPerformance) => (
                <div
                  key={subject.subject}
                  className="flex items-center justify-between p-3 border rounded-lg"
                >
                  <div className="flex-1">
                    <p className="font-medium">{subject.subject}</p>
                    <p className="text-sm text-muted-foreground">
                      {subject.total} assessments
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-bold">{subject.average}%</p>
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
                  </div>
                </div>
              )
            )}
          </div>
        </div>

        {/* Report Footer */}
        <div className="pt-4 border-t text-sm text-muted-foreground">
          <p>Generated: {new Date(report.generatedAt).toLocaleString()}</p>
          <p className="mt-2">
            Total Assessments: {report.academics.totalAssessments}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
