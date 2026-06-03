import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import DownloadIcon from "@mui/icons-material/Download";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface ISubject {
  name: string;
  score: number;
  grade: string;
  points: number;
  position: number;
}

interface ITranscriptRecord {
  id: string;
  year: number;
  term: string;
  subjects: ISubject[];
  meanGrade: string;
  meanPoints: number;
  outOf: number;
  position: number;
}

import { useQuery } from "@tanstack/react-query";
import { fetchStudentTranscriptInfo, fetchStudentTranscriptHistory } from "@/lib/api/students";

interface StudentTranscriptProps {
  studentId: string; // Renamed from _studentId for consistency
}

export function StudentTranscript({ studentId }: StudentTranscriptProps) {

  // Fetch Student Info
  const { data: studentInfo, isLoading: loadingInfo } = useQuery({
    queryKey: ["student-transcript-info", studentId],
    queryFn: () => fetchStudentTranscriptInfo(studentId),
    enabled: !!studentId
  });

  // Fetch Academic History (Mocking actual grade aggregation for now as it requires complex joins/views)
  // In a real scenario, this would likely come from a `transcript_records` view
  const { data: academicHistory = [], isLoading: loadingHistory } = useQuery({
    queryKey: ["student-transcript-history", studentId],
    queryFn: async () => {
      const history = await fetchStudentTranscriptHistory(studentId);
      if (!history || history.length === 0) return [];
      return history as ITranscriptRecord[];
    },
    enabled: !!studentId
  });

  const _calculateGrade = (score: number) => {
      if (score >= 80) return "A";
      if (score >= 75) return "A-";
      if (score >= 70) return "B+";
      if (score >= 65) return "B";
      if (score >= 60) return "B-";
      if (score >= 55) return "C+";
      if (score >= 50) return "C";
      if (score >= 45) return "C-";
      if (score >= 40) return "D+";
      if (score >= 35) return "D";
      return "E";
  };
   const _calculatePoints = (score: number) => {
      if (score >= 80) return 12;
      if (score >= 75) return 11;
      if (score >= 70) return 10;
      if (score >= 65) return 9;
      if (score >= 60) return 8;
      if (score >= 55) return 7;
      if (score >= 50) return 6;
      if (score >= 45) return 5;
      if (score >= 40) return 4;
      if (score >= 35) return 3;
      return 1; // Simplification
  };

  if (loadingInfo || loadingHistory) {
      return <Box>Loading transcript...</Box>;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Box>
          <Box component="h2" sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{studentInfo?.name}</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            {studentInfo?.admissionNumber} • {studentInfo?.class} • {studentInfo?.stream}
          </Box>
        </Box>
        <Button>
          <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
          Download Transcript
        </Button>
      </Box>

      {/* Performance Summary - Using real aggregation */}
      <Box sx={{ display: 'grid', gap: 2 ,  gridTemplateColumns: { md: 'repeat(3, 1fr)' } }}>
        <Card>
          <CardContent sx={{ pt: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Current GPA</Box>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, mt: 0.5 }}>
                    {academicHistory.length > 0 ? (academicHistory[0].meanPoints / 3).toFixed(1) : "N/A"}
                </Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Out of 4.0</Box>
              </Box>
              <TrendingUpIcon sx={{ height: 32, width: 32, color: 'success.main' }} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ pt: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Class Rank</Box>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, mt: 0.5 }}>-</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Not calculated</Box>
              </Box>
              <EmojiEventsIcon sx={{ height: 32, width: 32, color: 'warning.main' }} />
            </Box>
          </CardContent>
        </Card>

        <Card>
          <CardContent sx={{ pt: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Mean Grade</Box>
                <Box component="p" sx={{ fontSize: '1.5rem', fontWeight: 700, mt: 0.5 }}>
                    {academicHistory.length > 0 ? academicHistory[0].meanGrade : "N/A"}
                </Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                   {academicHistory.length > 0 ? academicHistory[0].meanPoints : 0} points
                </Box>
              </Box>
              <EmojiEventsIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* Academic History */}
      {academicHistory.length === 0 ? (
          <Card><CardContent sx={{ p: 4, textAlign: 'center', color: 'text.secondary' }}>No academic records found.</CardContent></Card>
      ) : (
          academicHistory.map((record: ITranscriptRecord) => (
            <Card key={record.id}>
              <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box>
                    <CardTitle>
                      {record.year} - {record.term}
                    </CardTitle>
                    <CardDescription>
                      Mean Grade: {record.meanGrade} ({record.meanPoints} points)
                    </CardDescription>
                  </Box>
                  <Badge variant="outline" sx={{ fontSize: '1.125rem', px: 2, py: 1 }}>
                    {record.meanGrade}
                  </Badge>
                </Box>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Subject</TableHead>
                      <TableHead>Score</TableHead>
                      <TableHead>Grade</TableHead>
                      <TableHead>Points</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {record.subjects.map((subject: ISubject) => (
                      <TableRow key={subject.name}>
                        <TableCell sx={{ fontWeight: 500 }}>{subject.name}</TableCell>
                        <TableCell>{subject.score}%</TableCell>
                        <TableCell>
                          <Badge variant="outline">{subject.grade}</Badge>
                        </TableCell>
                        <TableCell>{subject.points}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow sx={{ fontWeight: 700, bgcolor: 'grey.100' }}>
                      <TableCell>Mean Performance</TableCell>
                      <TableCell>
                        {(
                          record.subjects.reduce((sum: number, s: ISubject) => sum + s.score, 0) /
                          (record.subjects.length || 1)
                        ).toFixed(1)}
                        %
                      </TableCell>
                      <TableCell>
                        <Badge>{record.meanGrade}</Badge>
                      </TableCell>
                      <TableCell>{record.meanPoints}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          ))
      )}
    </Box>
  );
}
