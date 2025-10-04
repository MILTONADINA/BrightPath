import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Download, Printer } from "lucide-react";
import { useStudentReport } from "@/hooks/useStudentReport";
import { Skeleton } from "@/components/ui/skeleton";
import { TermReport, SubjectPerformance } from "@/types/common";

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
    link.download = `report_${report.student.name}_${new Date().toISOString()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-8 w-1/3" />
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-20 w-full" />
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
      <CardHeader className="flex flex-row items-center justify-between print:border-b">
        <div>
          <CardTitle className="text-2xl">{report.student.name}</CardTitle>
          <p className="text-sm text-muted-foreground">
            {report.student.class} • {report.student.admissionNumber}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <Button variant="outline" size="sm" onClick={handlePrint}>
            <Printer className="h-4 w-4 mr-2" />
            Print
          </Button>
          <Button variant="outline" size="sm" onClick={handleDownload}>
            <Download className="h-4 w-4 mr-2" />
            Download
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
              <p className="text-2xl font-bold">
                {report.attendance.rate}%
              </p>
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
            {report.academics.subjectPerformance.map((subject: SubjectPerformance, index: number) => (
              <div
                key={index}
                className="flex items-center justify-between p-3 border rounded-lg"
              >
                <div className="flex-1">
                  <p className="font-medium">{subject.subject}</p>
                  <p className="text-sm text-muted-foreground">
                    {(subject as any).scores?.length || 0} assessments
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
            ))}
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
