/**
 * Student Home
 * Student dashboard - grades, timetable, materials
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BookOpen, Calendar, FileText, DollarSign } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";

export default function StudentHome() {
  const stats = [
    { label: "My Courses", value: "0", icon: BookOpen, color: "text-primary" },
    { label: "Today's Classes", value: "0", icon: Calendar, color: "text-accent" },
    { label: "Recent Grades", value: "0", icon: FileText, color: "text-success" },
    { label: "Outstanding Fees", value: "KES 0", icon: DollarSign, color: "text-warning" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Home"
        description="Your academic progress and schedule"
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
          <CardTitle>Today's Schedule</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No classes scheduled for today
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
