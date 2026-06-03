import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import DownloadIcon from "@mui/icons-material/Download";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useQuery } from "@tanstack/react-query";
import { fetchStudentGradesCard } from "@/lib/api/parent";
import { Box } from "@mui/material";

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
        <CardContent sx={{ p: 2, textAlign: 'center' }}>Loading grades...</CardContent>
      </Card>
    );
  }

  const { subjects = [], overallAverage = 0 } = reportData || {};

  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MenuBookIcon sx={{ height: 20, width: 20 }} />
            Academic Performance
          </CardTitle>
          <Button variant="outline" size="sm">
            <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
            Report Card
          </Button>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box sx={{ p: 2, bgcolor: 'grey.100', borderRadius: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Overall Average</Box>
            <Badge variant="default">{overallAverage.toFixed(1)}%</Badge>
          </Box>
          <Progress value={overallAverage} sx={{ height: 8 }} />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {subjects.length === 0 ? (
            <Box sx={{ textAlign: 'center', fontSize: '0.875rem', color: 'text.secondary' }}>No grades recorded yet</Box>
          ) : (
            subjects.map((subject: ISubject) => (
              <Box key={subject.name} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
                <Box sx={{ flex: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                    <Box component="p" sx={{ fontWeight: 500 }}>{subject.name}</Box>
                     <TrendingUpIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                  </Box>
                  <Progress value={subject.score} sx={{ height: 6 }} />
                </Box>
                <Box sx={{ textAlign: 'right', ml: 2 }}>
                  <Box component="p" sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{subject.score}</Box>
                  <Badge variant="outline" sx={{ mt: 0.5 }}>
                    {subject.grade}
                  </Badge>
                </Box>
              </Box>
            ))
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
