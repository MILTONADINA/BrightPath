import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import DownloadIcon from "@mui/icons-material/Download";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useQuery } from "@tanstack/react-query";
import { fetchStudentGradesCard } from "@/lib/api/parent";

interface ISubject {
  name: string;
  score: number;
  grade: string;
  trend?: string;
}

interface StudentGradesCardProps {
  studentId: string;
}

export function StudentGradesCard({ studentId }: StudentGradesCardProps) {
  
  const { data: reportData, isLoading } = useQuery({
    queryKey: ["student-grades-card", studentId],
    queryFn: () => fetchStudentGradesCard(studentId),
    enabled: !!studentId
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-4 text-center">Loading grades...</CardContent>
      </Card>
    );
  }

  const { subjects = [], overallAverage = 0 } = reportData || {};

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <MenuBookIcon className="h-5 w-5" />
            Academic Performance
          </CardTitle>
          <Button variant="outline" size="sm">
            <DownloadIcon className="mr-2 h-4 w-4" />
            Report Card
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="p-4 bg-muted rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-muted-foreground">Overall Average</p>
            <Badge variant="default">{overallAverage.toFixed(1)}%</Badge>
          </div>
          <Progress value={overallAverage} className="h-2" />
        </div>

        <div className="space-y-3">
          {subjects.length === 0 ? (
            <div className="text-center text-sm text-muted-foreground">No grades recorded yet</div>
          ) : (
            subjects.map((subject: ISubject) => (
              <div key={subject.name} className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-medium">{subject.name}</p>
                     <TrendingUpIcon className="h-4 w-4 text-green-500" />
                  </div>
                  <Progress value={subject.score} className="h-1.5" />
                </div>
                <div className="text-right ml-4">
                  <p className="text-lg font-bold">{subject.score}</p>
                  <Badge variant="outline" className="mt-1">
                    {subject.grade}
                  </Badge>
                </div>
              </div>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}
