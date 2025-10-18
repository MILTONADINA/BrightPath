/**
 * Platform Admin Dashboard
 * Overview dashboard for platform administrators and vendors
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Building2, Users, Package, Activity } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";

export default function PlatformDashboard() {
  const stats = [
    { label: "Active Tenants", value: "0", icon: Building2, color: "text-primary" },
    { label: "Total Users", value: "0", icon: Users, color: "text-accent" },
    { label: "Active Subscriptions", value: "0", icon: Package, color: "text-success" },
    { label: "System Health", value: "100%", icon: Activity, color: "text-success" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Admin Dashboard"
        description="Monitor tenants, subscriptions, and platform health"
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
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              No recent activity
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>System Alerts</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              All systems operational
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
