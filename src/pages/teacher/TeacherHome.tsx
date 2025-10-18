/**
 * Teacher Home
 * Personal dashboard for teachers - classes, attendance, grading
 */

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, ClipboardCheck, FileText, Calendar } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";

export default function TeacherHome() {
  const stats = [
    { label: "My Classes", value: "0", icon: Users, color: "text-primary" },
    { label: "Pending Attendance", value: "0", icon: ClipboardCheck, color: "text-warning" },
    { label: "Ungraded Submissions", value: "0", icon: FileText, color: "text-destructive" },
    { label: "Today's Lessons", value: "0", icon: Calendar, color: "text-accent" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teacher Home"
        description="Manage your classes and students"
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
