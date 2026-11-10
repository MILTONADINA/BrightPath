import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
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

import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { flattenRecordPages, nextRecordPageParam } from "@/lib/api/students/record-page-model";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { fetchStudentTranscriptInfo, fetchStudentTranscriptHistory } from "@/lib/api/students";
import { useToast } from "@/hooks/useToast";

interface StudentTranscriptProps {
  studentId: string; // Renamed from _studentId for consistency
}

export function StudentTranscript({ studentId }: StudentTranscriptProps) {
  const { toast } = useToast();

  // Fetch Student Info
  const { data: studentInfo, isLoading: loadingInfo } = useQuery({
    queryKey: ["student-transcript-info", studentId],
    queryFn: () => fetchStudentTranscriptInfo(studentId),
    enabled: !!studentId
  });

  // Academic history: GET /students/:id/transcript-history, one bounded page at
  // a time (INV-TRUTH-022). "Load older records" continues while hasNextPage.
  const history = useInfiniteQuery({
    queryKey: ["student-transcript-history", studentId],
    queryFn: ({ pageParam }) => fetchStudentTranscriptHistory(studentId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: nextRecordPageParam,
    enabled: !!studentId
  });
  const academicHistory = flattenRecordPages(history.data) as ITranscriptRecord[];
  const loadingHistory = history.isLoading;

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

  const handleDownload = () => {
    // A partial transcript must not be printed as the whole record (INV-TRUTH-004).
    if (history.hasNextPage) {
      toast({
        title: "Load all records first",
        description: "Load older records before downloading the full transcript.",
        variant: "destructive",
      });
      return;
    }
    if (academicHistory.length === 0) {
      toast({
        title: "Nothing to download",
        description: "This student has no academic records yet.",
        variant: "destructive",
      });
      return;
    }
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text("Academic Transcript", 20, 20);
    doc.setFontSize(11);
    doc.text(studentInfo?.name || "Student", 20, 30);
    doc.text(
      [studentInfo?.admissionNumber, studentInfo?.class, studentInfo?.stream]
        .filter(Boolean)
        .join("  •  "),
      20,
      37,
    );

    let cursorY = 47;
    academicHistory.forEach((record: ITranscriptRecord) => {
      doc.setFontSize(12);
      doc.text(
        `${record.year} - ${record.term}  (Mean: ${record.meanGrade}, ${record.meanPoints} pts)`,
        20,
        cursorY,
      );
      autoTable(doc, {
        startY: cursorY + 4,
        head: [["Subject", "Score", "Grade", "Points"]],
        body: record.subjects.map((s: ISubject) => [
          s.name,
          `${s.score}%`,
          s.grade,
          String(s.points),
        ]),
        theme: "striped",
        headStyles: { fillColor: [41, 128, 185] },
      });
      cursorY =
        (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 20;
      cursorY += 12;
    });

    const safeName = (studentInfo?.admissionNumber || studentId).replace(/[^\w-]/g, "_");
    doc.save(`transcript-${safeName}.pdf`);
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
        {CLIENT_ROW_EXPORT_ADMITTED && (
          <Button onClick={handleDownload} disabled={academicHistory.length === 0}>
            <DownloadIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Download Transcript
          </Button>
        )}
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
      {history.hasNextPage && (
        <Button variant="outline" disabled={history.isFetchingNextPage} onClick={() => void history.fetchNextPage()}>
          {history.isFetchingNextPage ? "Loading…" : "Load older records"}
        </Button>
      )}
    </Box>
  );
}
