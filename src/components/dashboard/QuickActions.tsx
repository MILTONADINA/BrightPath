import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { UserPlus, FileText, DollarSign, Calendar, BookOpen, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";

export function QuickActions() {
  const navigate = useNavigate();

  const actions = [
    {
      icon: UserPlus,
      label: "Add Student",
      description: "Register new student",
      onClick: () => navigate("/students"),
      color: "text-blue-500",
    },
    {
      icon: Calendar,
      label: "Mark Attendance",
      description: "Record today's attendance",
      onClick: () => navigate("/attendance/mark"),
      color: "text-green-500",
    },
    {
      icon: FileText,
      label: "Create Invoice",
      description: "Generate fee invoice",
      onClick: () => navigate("/fees"),
      color: "text-yellow-500",
    },
    {
      icon: BookOpen,
      label: "Enter Grades",
      description: "Record student grades",
      onClick: () => navigate("/grades"),
      color: "text-purple-500",
    },
    {
      icon: DollarSign,
      label: "Record Payment",
      description: "Log fee payment",
      onClick: () => navigate("/fees"),
      color: "text-emerald-500",
    },
    {
      icon: Users,
      label: "View Reports",
      description: "Access analytics",
      onClick: () => navigate("/analytics"),
      color: "text-orange-500",
    },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick Actions</CardTitle>
        <CardDescription>Common tasks and shortcuts</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {actions.map((action, index) => {
            const Icon = action.icon;
            return (
              <Button
                key={index}
                variant="outline"
                className="h-auto flex-col items-start gap-2 p-4"
                onClick={action.onClick}
              >
                <Icon className={`h-5 w-5 ${action.color}`} />
                <div className="text-left">
                  <p className="font-semibold">{action.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {action.description}
                  </p>
                </div>
              </Button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
