import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Trophy, Medal, Award } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function StudentRankings() {
  const [selectedClass, setSelectedClass] = useState<string>("all");
  const [selectedSubject, setSelectedSubject] = useState<string>("all");

  const { data: rankings, isLoading } = useQuery({
    queryKey: ["student-rankings", selectedClass, selectedSubject],
    queryFn: async () => {
      // Mock ranking data
      return [
        {
          rank: 1,
          studentName: "Alice Johnson",
          admissionNumber: "2024001",
          meanScore: 92.5,
          grade: "A",
          classSection: "Form 4A",
        },
        {
          rank: 2,
          studentName: "Bob Smith",
          admissionNumber: "2024002",
          meanScore: 89.3,
          grade: "A-",
          classSection: "Form 4A",
        },
        {
          rank: 3,
          studentName: "Carol Williams",
          admissionNumber: "2024003",
          meanScore: 87.8,
          grade: "B+",
          classSection: "Form 4B",
        },
        {
          rank: 4,
          studentName: "David Brown",
          admissionNumber: "2024004",
          meanScore: 85.2,
          grade: "B+",
          classSection: "Form 4A",
        },
        {
          rank: 5,
          studentName: "Emma Davis",
          admissionNumber: "2024005",
          meanScore: 83.7,
          grade: "B",
          classSection: "Form 4B",
        },
      ];
    },
  });

  const { data: classes } = useQuery({
    queryKey: ["class-sections"],
    queryFn: async () => {
      const { data } = await supabase.from("class_sections").select("id, name");
      return data || [];
    },
  });

  const getRankIcon = (rank: number) => {
    if (rank === 1) return <Trophy className="h-5 w-5 text-yellow-500" />;
    if (rank === 2) return <Medal className="h-5 w-5 text-gray-400" />;
    if (rank === 3) return <Medal className="h-5 w-5 text-amber-600" />;
    return <Award className="h-5 w-5 text-muted-foreground" />;
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        {[...Array(5)].map((_, i) => (
          <Skeleton key={i} className="h-20" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Student Rankings & Leaderboards</h1>
        <p className="text-muted-foreground">
          View top performing students across classes and subjects
        </p>
      </div>

      <div className="flex gap-4">
        <Select value={selectedClass} onValueChange={setSelectedClass}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Select class" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Classes</SelectItem>
            {classes?.map((cls) => (
              <SelectItem key={cls.id} value={cls.id}>
                {cls.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={selectedSubject} onValueChange={setSelectedSubject}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Select subject" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Subjects</SelectItem>
            <SelectItem value="math">Mathematics</SelectItem>
            <SelectItem value="science">Science</SelectItem>
            <SelectItem value="english">English</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-4">
        {rankings?.map((student) => (
          <Card
            key={student.rank}
            className={student.rank <= 3 ? "border-primary" : ""}
          >
            <CardContent className="flex items-center justify-between p-6">
              <div className="flex items-center gap-4">
                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-muted">
                  {getRankIcon(student.rank)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold">{student.studentName}</h3>
                    <Badge variant="outline">{student.admissionNumber}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {student.classSection}
                  </p>
                </div>
              </div>

              <div className="text-right">
                <div className="text-2xl font-bold">{student.meanScore}</div>
                <Badge
                  variant={
                    student.grade.startsWith("A") ? "default" : "secondary"
                  }
                >
                  Grade: {student.grade}
                </Badge>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ranking Statistics</CardTitle>
          <CardDescription>Performance insights and trends</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <p className="text-sm text-muted-foreground">Top Student</p>
              <p className="text-xl font-bold">{rankings?.[0]?.studentName}</p>
              <p className="text-sm">Mean Score: {rankings?.[0]?.meanScore}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Class Average</p>
              <p className="text-xl font-bold">84.5</p>
              <p className="text-sm">+2.3 from last term</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Grade Distribution</p>
              <p className="text-xl font-bold">68% A-B</p>
              <p className="text-sm">Strong performance</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
