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
  
  const calculateGrade = (score: number) => {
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
   const calculatePoints = (score: number) => {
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
      return <div>Loading transcript...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{studentInfo?.name}</h2>
          <p className="text-muted-foreground">
            {studentInfo?.admissionNumber} • {studentInfo?.class} • {studentInfo?.stream}
          </p>
        </div>
        <Button>
          <DownloadIcon className="h-4 w-4 mr-2" />
          Download Transcript
        </Button>
      </div>

      {/* Performance Summary - Using real aggregation */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Current GPA</p>
                <p className="text-2xl font-bold mt-1">
                    {academicHistory.length > 0 ? (academicHistory[0].meanPoints / 3).toFixed(1) : "N/A"}
                </p>
                <p className="text-xs text-muted-foreground">Out of 4.0</p>
              </div>
              <TrendingUpIcon className="h-8 w-8 text-success" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Class Rank</p>
                <p className="text-2xl font-bold mt-1">-</p>
                <p className="text-xs text-muted-foreground">Not calculated</p>
              </div>
              <EmojiEventsIcon className="h-8 w-8 text-warning" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Mean Grade</p>
                <p className="text-2xl font-bold mt-1">
                    {academicHistory.length > 0 ? academicHistory[0].meanGrade : "N/A"}
                </p>
                <p className="text-xs text-muted-foreground">
                   {academicHistory.length > 0 ? academicHistory[0].meanPoints : 0} points
                </p>
              </div>
              <EmojiEventsIcon className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Academic History */}
      {academicHistory.length === 0 ? (
          <Card><CardContent className="p-8 text-center text-muted-foreground">No academic records found.</CardContent></Card>
      ) : (
          academicHistory.map((record: ITranscriptRecord) => (
            <Card key={record.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>
                      {record.year} - {record.term}
                    </CardTitle>
                    <CardDescription>
                      Mean Grade: {record.meanGrade} ({record.meanPoints} points)
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className="text-lg px-4 py-2">
                    {record.meanGrade}
                  </Badge>
                </div>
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
                        <TableCell className="font-medium">{subject.name}</TableCell>
                        <TableCell>{subject.score}%</TableCell>
                        <TableCell>
                          <Badge variant="outline">{subject.grade}</Badge>
                        </TableCell>
                        <TableCell>{subject.points}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow className="font-bold bg-muted">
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
    </div>
  );
}
