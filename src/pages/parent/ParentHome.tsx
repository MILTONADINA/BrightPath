/**
 * Parent Home
 * Parent dashboard - child's progress, fees, communication
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GraduationCap, DollarSign, ClipboardCheck, MessageSquare } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";

export default function ParentHome() {
  const stats = [
    { label: "Children", value: "0", icon: GraduationCap, color: "text-primary" },
    { label: "Outstanding Fees", value: "KES 0", icon: DollarSign, color: "text-destructive" },
    { label: "Attendance Rate", value: "0%", icon: ClipboardCheck, color: "text-success" },
    { label: "Unread Messages", value: "0", icon: MessageSquare, color: "text-accent" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Parent Home"
        description="Track your child's progress"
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
          <CardTitle>My Children</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No children linked to your account
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
