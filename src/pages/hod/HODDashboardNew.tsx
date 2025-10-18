/**
 * HOD Dashboard
 * Department-level oversight and management
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, CheckCircle, AlertCircle, TrendingUp } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";

export default function HODDashboardNew() {
  const stats = [
    { label: "Department Staff", value: "0", icon: Users, color: "text-primary" },
    { label: "Verified Grades", value: "0", icon: CheckCircle, color: "text-success" },
    { label: "Pending Verification", value: "0", icon: AlertCircle, color: "text-warning" },
    { label: "Pass Rate", value: "0%", icon: TrendingUp, color: "text-accent" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Department Dashboard"
        description="Manage your department and verify grades"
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
          <CardTitle>Department Overview</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Coverage, performance, and intervention tracking for your department
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
