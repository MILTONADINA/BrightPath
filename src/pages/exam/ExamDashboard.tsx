/**
 * Exam Officer Dashboard
 * School-wide assessment management and verification
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ClipboardCheck, AlertCircle, CheckCircle, Calendar } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";

export default function ExamDashboard() {
  const stats = [
    { label: "Total Assessments", value: "0", icon: ClipboardCheck, color: "text-primary" },
    { label: "Pending Verification", value: "0", icon: AlertCircle, color: "text-warning" },
    { label: "Verified", value: "0", icon: CheckCircle, color: "text-success" },
    { label: "Upcoming Exams", value: "0", icon: Calendar, color: "text-accent" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Exam Officer Dashboard"
        description="Manage school-wide assessments and verification"
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, index) => (
          <Card key={index}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.label}
              </CardTitle>
              <stat.icon className={`h-5 w-5 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Coverage Matrix</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Assessment coverage by subject and class
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
