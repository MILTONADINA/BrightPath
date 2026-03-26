import { useState } from "react";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import MilitaryTechIcon from "@mui/icons-material/MilitaryTech";
import { useQuery } from "@tanstack/react-query";
import { fetchStudentRankings } from "@/lib/api/grades";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import Box from "@mui/material/Box";

export default function StudentRankings() {
  const [selectedClass, setSelectedClass] = useState<string>("all");
  const [selectedSubject, setSelectedSubject] = useState<string>("all");

  const { data: rankings, isLoading } = useQuery({
    queryKey: ["student-rankings", selectedClass, selectedSubject],
    queryFn: async () => {
      const classFilter = selectedClass !== "all" ? selectedClass : undefined;
      const subjectFilter = selectedSubject !== "all" ? selectedSubject : undefined;
      return fetchStudentRankings(classFilter, subjectFilter);
    },
  });

  const getRankIcon = (rank: number) => {
    if (rank === 1) return <EmojiEventsIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />;
    if (rank === 2) return <MilitaryTechIcon sx={{ height: 20, width: 20, color: 'text.disabled' }} />;
    if (rank === 3) return <MilitaryTechIcon sx={{ height: 20, width: 20, color: 'warning.dark' }} />;
    return <EmojiEventsIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />;
  };

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Skeleton sx={{ height: 32, width: 256 }} />
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} sx={{ height: 80 }} />
        ))}
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Student Rankings & Leaderboards</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          View top performing students across classes and subjects
        </Box>
      </div>

      <Box sx={{ display: 'flex', gap: 2 }}>
        <Select value={selectedClass} onValueChange={setSelectedClass}>
          <SelectTrigger sx={{ width: 192 }}>
            <SelectValue placeholder="Select class" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Classes</SelectItem>
          </SelectContent>
        </Select>

        <Select value={selectedSubject} onValueChange={setSelectedSubject}>
          <SelectTrigger sx={{ width: 192 }}>
            <SelectValue placeholder="Select subject" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Subjects</SelectItem>
            <SelectItem value="math">Mathematics</SelectItem>
            <SelectItem value="science">Science</SelectItem>
            <SelectItem value="english">English</SelectItem>
          </SelectContent>
        </Select>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {rankings?.map((student) => (
          <Card
            key={student.rank}
            className={student.rank <= 3 ? "border-primary" : ""}
          >
            <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '48px', height: '48px', borderRadius: '9999px', bgcolor: 'action.hover' }}>
                  {getRankIcon(student.rank)}
                </Box>
                <div>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box component="h3" sx={{ fontWeight: 600 }}>{student.studentName}</Box>
                    <Badge variant="outline">{student.admissionNumber}</Badge>
                  </Box>
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {student.classSection}
                  </Box>
                </div>
              </Box>

              <Box sx={{ textAlign: 'right' }}>
                <Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{student.meanScore}</Box>
                <Badge
                  variant={
                    student.grade.startsWith("A") ? "default" : "secondary"
                  }
                >
                  Grade: {student.grade}
                </Badge>
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      <Card>
        <CardHeader>
          <CardTitle>Ranking Statistics</CardTitle>
          <CardDescription>Performance insights and trends</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Top Student</Box>
              <Box component="p" sx={{ fontSize: '1.25rem', fontWeight: 700 }}>{rankings?.[0]?.studentName}</Box>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>Mean Score: {rankings?.[0]?.meanScore}</Box>
            </div>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Class Average</Box>
              <Box component="p" sx={{ fontSize: '1.25rem', fontWeight: 700 }}>84.5</Box>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>+2.3 from last term</Box>
            </div>
            <div>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Grade Distribution</Box>
              <Box component="p" sx={{ fontSize: '1.25rem', fontWeight: 700 }}>68% A-B</Box>
              <Box component="p" sx={{ fontSize: '0.875rem' }}>Strong performance</Box>
            </div>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
