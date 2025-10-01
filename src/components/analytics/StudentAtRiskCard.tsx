import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { AlertTriangle, TrendingDown, Calendar, BookOpen } from "lucide-react";
import { useStudentsAtRisk } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

export function StudentAtRiskCard() {
  const { data: atRiskStudents, isLoading } = useStudentsAtRisk();

  if (isLoading) return <LoadingSpinner />;
  if (!atRiskStudents || atRiskStudents.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-warning" />
            Students at Risk
          </CardTitle>
          <CardDescription>No students currently at risk</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const topAtRisk = atRiskStudents.slice(0, 5);

  const getRiskColor = (level: string) => {
    switch (level) {
      case "high":
        return "destructive";
      case "medium":
        return "secondary";
      case "low":
        return "outline";
      default:
        return "default";
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Students At Risk
            </CardTitle>
            <CardDescription>
              Students requiring immediate intervention
            </CardDescription>
          </div>
          <Badge variant="destructive" className="text-lg">
            {atRiskStudents.length}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {topAtRisk.map((student) => (
          <div key={student.id} className="border rounded-lg p-4 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h4 className="font-semibold">{student.name}</h4>
                <p className="text-sm text-muted-foreground">
                  {student.admissionNumber} • {student.class}
                </p>
              </div>
              <Badge variant={getRiskColor(student.riskLevel)}>
                {student.riskLevel} risk
              </Badge>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Risk Score</span>
                <span className="font-bold text-destructive">{student.riskScore}%</span>
              </div>
              <Progress value={student.riskScore} className="h-2" />
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">Risk Factors:</p>
              <div className="space-y-1">
                {student.reasons.map((reason, index) => (
                  <div
                    key={index}
                    className="text-sm text-muted-foreground"
                  >
                    • {reason}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t">
              <Button size="sm" variant="outline">
                View Details
              </Button>
            </div>
          </div>
        ))}

        <Button variant="outline" className="w-full">
          View All At-Risk Students
        </Button>
      </CardContent>
    </Card>
  );
}
