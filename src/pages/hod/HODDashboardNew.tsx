/**
 * HOD Dashboard
 * Department-level oversight and management
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, CheckCircle, AlertCircle, TrendingUp, Shield } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { useNavigate } from "react-router-dom";

export default function HODDashboardNew() {
  const navigate = useNavigate();
  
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

      <div className="grid gap-4 md:grid-cols-2">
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

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Department Delegations
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Grant permissions to other staff when you're unavailable
            </p>
            <Button onClick={() => navigate("/hod/delegations")} className="w-full">
              Manage Delegations
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
