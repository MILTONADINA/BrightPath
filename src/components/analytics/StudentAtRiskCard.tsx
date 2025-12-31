import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import WarningIcon from "@mui/icons-material/Warning";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useStudentsAtRisk } from "@/hooks/useAdvancedAnalytics";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import type { StudentAtRisk } from "@/types/analytics";

export function StudentAtRiskCard() {
  const { data, isLoading } = useStudentsAtRisk();
  const atRiskStudents = (data ?? []) as StudentAtRisk[];

  if (isLoading) return <LoadingSpinner />;
  if (atRiskStudents.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <WarningIcon className="h-5 w-5 text-warning" />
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
        <div className="flex items-center justify-between gap-4 sm:gap-3">
          <div className="min-w-0 flex-1">
            <CardTitle className="flex items-center gap-3 sm:gap-2 text-2xl sm:text-xl md:text-lg">
              <WarningIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5 text-destructive shrink-0" />
              <span className="truncate">Students At Risk</span>
            </CardTitle>
            <CardDescription className="text-base sm:text-sm">
              Students requiring immediate intervention
            </CardDescription>
          </div>
          <Badge
            variant="destructive"
            className="text-2xl sm:text-xl md:text-lg px-4 sm:px-3 py-2 sm:py-1.5 shrink-0"
          >
            {atRiskStudents.length}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-6 sm:space-y-5 md:space-y-4">
        {topAtRisk.map((student) => (
          <div
            key={student.id}
            className="border rounded-lg p-6 sm:p-5 md:p-4 space-y-4 sm:space-y-3"
          >
            <div className="flex items-start justify-between gap-4 sm:gap-3">
              <div className="min-w-0 flex-1">
                <h4 className="font-semibold text-xl sm:text-lg md:text-base truncate">
                  {student.name}
                </h4>
                <p className="text-base sm:text-sm text-muted-foreground">
                  {student.admissionNumber} • {student.class}
                </p>
              </div>
              <Badge
                variant={getRiskColor(student.riskLevel)}
                className="text-sm sm:text-xs shrink-0"
              >
                {student.riskLevel} risk
              </Badge>
            </div>

            <div className="space-y-2.5 sm:space-y-2">
              <div className="flex items-center justify-between text-base sm:text-sm">
                <span>Risk Score</span>
                <span className="font-bold text-destructive text-lg sm:text-base">
                  {student.riskScore}%
                </span>
              </div>
              <Progress
                value={student.riskScore}
                className="h-3 sm:h-2.5 md:h-2"
              />
            </div>

            <div className="space-y-2.5 sm:space-y-2">
              <p className="text-base sm:text-sm font-medium">Risk Factors:</p>
              <div className="space-y-1.5 sm:space-y-1">
                {student.reasons.map((reason, index) => (
                  <div
                    key={`${student.id}-reason-${index}-${reason.slice(0, 20)}`}
                    className="text-base sm:text-sm text-muted-foreground"
                  >
                    • {reason}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 sm:pt-2 border-t">
              <Button
                size="sm"
                variant="outline"
                className="touch-manipulation min-h-[44px] sm:min-h-[40px] text-base sm:text-sm"
              >
                View Details
              </Button>
            </div>
          </div>
        ))}

        <Button
          variant="outline"
          className="w-full touch-manipulation min-h-[48px] sm:min-h-[44px] text-base sm:text-sm"
        >
          View All At-Risk Students
        </Button>
      </CardContent>
    </Card>
  );
}
