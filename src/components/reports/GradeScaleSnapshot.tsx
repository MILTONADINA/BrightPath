import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface GradeScaleSnapshotProps {
  termId: string;
  showInReport?: boolean;
}

export function GradeScaleSnapshot({ termId, showInReport = false }: GradeScaleSnapshotProps) {
  const { data: gradeScale } = useQuery({
    queryKey: ["grade-scale-snapshot", termId],
    queryFn: async () => {
      // In production, this would fetch from a grade_scale_snapshots table
      // For now, return default grading scale
      return [
        { grade: "A", minScore: 80, maxScore: 100, points: 12, description: "Excellent" },
        { grade: "A-", minScore: 75, maxScore: 79, points: 11, description: "Very Good" },
        { grade: "B+", minScore: 70, maxScore: 74, points: 10, description: "Good" },
        { grade: "B", minScore: 65, maxScore: 69, points: 9, description: "Above Average" },
        { grade: "B-", minScore: 60, maxScore: 64, points: 8, description: "Average" },
        { grade: "C+", minScore: 55, maxScore: 59, points: 7, description: "Below Average" },
        { grade: "C", minScore: 50, maxScore: 54, points: 6, description: "Pass" },
        { grade: "C-", minScore: 45, maxScore: 49, points: 5, description: "Weak Pass" },
        { grade: "D+", minScore: 40, maxScore: 44, points: 4, description: "Poor" },
        { grade: "D", minScore: 35, maxScore: 39, points: 3, description: "Very Poor" },
        { grade: "D-", minScore: 30, maxScore: 34, points: 2, description: "Fail" },
        { grade: "E", minScore: 0, maxScore: 29, points: 1, description: "Fail" },
      ];
    },
  });

  if (showInReport) {
    return (
      <div className="space-y-2">
        <h3 className="font-semibold text-sm">Grading Scale</h3>
        <div className="text-xs space-y-1">
          {gradeScale?.map((scale) => (
            <div key={scale.grade} className="flex items-center justify-between">
              <span className="font-medium">{scale.grade}</span>
              <span className="text-muted-foreground">
                {scale.minScore}-{scale.maxScore}% ({scale.points} pts) - {scale.description}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Current Grading Scale</CardTitle>
        <CardDescription>
          This grading scale snapshot is used for this term's report cards
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {gradeScale?.map((scale) => (
            <div
              key={scale.grade}
              className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <Badge variant="outline" className="font-bold">
                  {scale.grade}
                </Badge>
                <div>
                  <p className="font-medium">{scale.description}</p>
                  <p className="text-sm text-muted-foreground">
                    {scale.minScore}% - {scale.maxScore}%
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-semibold">{scale.points} points</p>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
