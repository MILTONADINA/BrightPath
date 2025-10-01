import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useAttendancePatterns } from "@/hooks/useAdvancedAnalytics";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, TrendingDown, Mail, MessageSquare } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";

interface AttendanceAlertsCardProps {
  classSectionId?: string;
}

export function AttendanceAlertsCard({ classSectionId }: AttendanceAlertsCardProps) {
  const { data: patterns, isLoading } = useAttendancePatterns(
    classSectionId,
    new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0], // Last 30 days
    new Date().toISOString().split("T")[0]
  );

  const atRiskStudents = patterns?.filter((p) => p.isAtRisk) || [];

  const handleContactParent = (studentId: string) => {
    // TODO: Implement parent contact functionality
    console.log("Contact parent for student:", studentId);
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          Loading attendance patterns...
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-orange-500" />
              Attendance Alerts
            </CardTitle>
            <CardDescription>Students with concerning attendance patterns (last 30 days)</CardDescription>
          </div>
          {atRiskStudents.length > 0 && (
            <Badge variant="destructive">{atRiskStudents.length} At Risk</Badge>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {atRiskStudents.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <TrendingDown className="h-12 w-12 mx-auto mb-2 opacity-20" />
            <p>No attendance concerns at this time</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Sessions</TableHead>
                <TableHead>Present</TableHead>
                <TableHead>Absent</TableHead>
                <TableHead>Rate</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {atRiskStudents.map((student) => (
                <TableRow key={student.student_id}>
                  <TableCell className="font-medium">{student.name}</TableCell>
                  <TableCell>{student.total}</TableCell>
                  <TableCell className="text-green-600">{student.present}</TableCell>
                  <TableCell className="text-red-600">{student.absent}</TableCell>
                  <TableCell>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-medium ${
                          student.attendanceRate < 60 ? "text-red-600" :
                          student.attendanceRate < 75 ? "text-orange-600" :
                          "text-green-600"
                        }`}>
                          {student.attendanceRate.toFixed(1)}%
                        </span>
                      </div>
                      <Progress 
                        value={student.attendanceRate} 
                        className={`h-1 ${
                          student.attendanceRate < 60 ? "[&>div]:bg-red-500" :
                          student.attendanceRate < 75 ? "[&>div]:bg-orange-500" :
                          "[&>div]:bg-green-500"
                        }`}
                      />
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleContactParent(student.student_id)}
                      >
                        <Mail className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleContactParent(student.student_id)}
                      >
                        <MessageSquare className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
