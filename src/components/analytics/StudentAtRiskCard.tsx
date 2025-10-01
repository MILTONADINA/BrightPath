import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { AlertTriangle, TrendingDown, Calendar, BookOpen } from "lucide-react";

export function StudentAtRiskCard() {
  // Mock data - students at risk of failing or dropping out
  const atRiskStudents = [
    {
      id: "1",
      name: "David Otieno",
      admissionNumber: "2024/015",
      class: "Form 3 West",
      riskScore: 85,
      riskLevel: "high",
      reasons: [
        { type: "attendance", score: 65, description: "Poor attendance - 65%" },
        { type: "grades", score: 55, description: "Declining grades" },
        { type: "behavior", score: 70, description: "3 behavioral incidents" },
      ],
      lastUpdated: "2024-01-15",
    },
    {
      id: "2",
      name: "Grace Njeri",
      admissionNumber: "2024/032",
      class: "Form 2 East",
      riskScore: 72,
      riskLevel: "medium",
      reasons: [
        { type: "attendance", score: 78, description: "Attendance dropping" },
        { type: "grades", score: 62, description: "Below average performance" },
      ],
      lastUpdated: "2024-01-14",
    },
    {
      id: "3",
      name: "James Wafula",
      admissionNumber: "2024/048",
      class: "Form 1 West",
      riskScore: 68,
      riskLevel: "medium",
      reasons: [
        { type: "fees", score: 45, description: "Outstanding fees" },
        { type: "behavior", score: 60, description: "Recent disciplinary issues" },
      ],
      lastUpdated: "2024-01-13",
    },
  ];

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

  const getRiskIcon = (type: string) => {
    switch (type) {
      case "attendance":
        return <Calendar className="h-4 w-4" />;
      case "grades":
        return <TrendingDown className="h-4 w-4" />;
      case "behavior":
        return <AlertTriangle className="h-4 w-4" />;
      case "fees":
        return <BookOpen className="h-4 w-4" />;
      default:
        return <AlertTriangle className="h-4 w-4" />;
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
        {atRiskStudents.map((student) => (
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
                    className="flex items-center gap-2 text-sm text-muted-foreground"
                  >
                    {getRiskIcon(reason.type)}
                    <span>{reason.description}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t">
              <p className="text-xs text-muted-foreground">
                Last updated: {student.lastUpdated}
              </p>
              <Button size="sm" variant="outline">
                Create Intervention Plan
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
