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

interface StudentTranscriptProps {
  _studentId: string;
}

export function StudentTranscript({ _studentId }: StudentTranscriptProps) {
  void _studentId;
  // Mock data
  const studentInfo = {
    name: "John Kamau",
    admissionNumber: "2024/001",
    class: "Form 4 East",
    stream: "Sciences",
  };

  const academicHistory = [
    {
      year: "2024",
      term: "Term 1",
      subjects: [
        { name: "Mathematics", score: 85, grade: "A", points: 12, position: 3 },
        { name: "English", score: 78, grade: "B+", points: 10, position: 5 },
        { name: "Kiswahili", score: 72, grade: "B", points: 9, position: 8 },
        { name: "Chemistry", score: 88, grade: "A", points: 12, position: 2 },
        { name: "Physics", score: 82, grade: "A-", points: 11, position: 4 },
        { name: "Biology", score: 80, grade: "A-", points: 11, position: 3 },
      ],
      meanGrade: "A-",
      meanPoints: 10.8,
      position: 4,
      outOf: 120,
    },
    {
      year: "2023",
      term: "Term 3",
      subjects: [
        { name: "Mathematics", score: 82, grade: "A-", points: 11, position: 4 },
        { name: "English", score: 75, grade: "B+", points: 10, position: 6 },
        { name: "Kiswahili", score: 70, grade: "B", points: 9, position: 10 },
        { name: "Chemistry", score: 85, grade: "A", points: 12, position: 3 },
        { name: "Physics", score: 80, grade: "A-", points: 11, position: 5 },
        { name: "Biology", score: 78, grade: "B+", points: 10, position: 4 },
      ],
      meanGrade: "B+",
      meanPoints: 10.5,
      position: 5,
      outOf: 120,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{studentInfo.name}</h2>
          <p className="text-muted-foreground">
            {studentInfo.admissionNumber} • {studentInfo.class} • {studentInfo.stream}
          </p>
        </div>
        <Button>
          <DownloadIcon className="h-4 w-4 mr-2" />
          Download Transcript
        </Button>
      </div>

      {/* Performance Summary */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Current GPA</p>
                <p className="text-2xl font-bold mt-1">3.6</p>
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
                <p className="text-2xl font-bold mt-1">4/120</p>
                <p className="text-xs text-muted-foreground">Top 3%</p>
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
                <p className="text-2xl font-bold mt-1">A-</p>
                <p className="text-xs text-muted-foreground">10.8 points</p>
              </div>
              <EmojiEventsIcon className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Academic History */}
      {academicHistory.map((record, index) => (
        <Card key={index}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>
                  {record.year} - {record.term}
                </CardTitle>
                <CardDescription>
                  Mean Grade: {record.meanGrade} ({record.meanPoints} points) • Position:{" "}
                  {record.position}/{record.outOf}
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
                  <TableHead>Position</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {record.subjects.map((subject, subIndex) => (
                  <TableRow key={subIndex}>
                    <TableCell className="font-medium">{subject.name}</TableCell>
                    <TableCell>{subject.score}%</TableCell>
                    <TableCell>
                      <Badge variant="outline">{subject.grade}</Badge>
                    </TableCell>
                    <TableCell>{subject.points}</TableCell>
                    <TableCell>
                      {subject.position}/{record.outOf}
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="font-bold bg-muted">
                  <TableCell>Mean Performance</TableCell>
                  <TableCell>
                    {(
                      record.subjects.reduce((sum, s) => sum + s.score, 0) /
                      record.subjects.length
                    ).toFixed(1)}
                    %
                  </TableCell>
                  <TableCell>
                    <Badge>{record.meanGrade}</Badge>
                  </TableCell>
                  <TableCell>{record.meanPoints}</TableCell>
                  <TableCell>
                    {record.position}/{record.outOf}
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ))}

      {/* Achievements */}
      <Card>
        <CardHeader>
          <CardTitle>Academic Achievements</CardTitle>
          <CardDescription>Notable achievements and awards</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[
              {
                title: "Top Performer in Sciences",
                description: "Term 1 2024 - Scored highest in Chemistry",
                date: "March 2024",
              },
              {
                title: "Academic Excellence Award",
                description: "Consistent performance in top 5 for 3 consecutive terms",
                date: "December 2023",
              },
              {
                title: "Mathematics Competition Winner",
                description: "1st Place in Inter-School Mathematics Competition",
                date: "October 2023",
              },
            ].map((achievement, index) => (
              <div key={index} className="flex items-start gap-3 p-3 border rounded-lg">
                <EmojiEventsIcon className="h-5 w-5 text-warning mt-1" />
                <div className="flex-1">
                  <p className="font-medium">{achievement.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {achievement.description}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">{achievement.date}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
