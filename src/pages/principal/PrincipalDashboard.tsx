/**
 * Principal Dashboard
 * Academic leadership and oversight
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TrendingUp, CheckCircle, AlertCircle, FileText } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";

export default function PrincipalDashboard() {
  const stats = [
    { label: "Attendance Rate", value: "0%", icon: TrendingUp, color: "text-success" },
    { label: "Pending Approvals", value: "0", icon: AlertCircle, color: "text-warning" },
    { label: "Ready for Release", value: "0", icon: CheckCircle, color: "text-success" },
    { label: "Reports Generated", value: "0", icon: FileText, color: "text-primary" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Principal Dashboard"
        description="Academic leadership and school oversight"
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
          <CardTitle>Grade Release Workflow</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No assessments awaiting release
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
