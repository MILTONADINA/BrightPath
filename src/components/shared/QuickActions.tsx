/**
 * Quick Actions Component
 * Provides quick access to common actions
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Mail, BookOpen, DollarSign, Users, Calendar } from "lucide-react";

export function QuickActions() {
  const navigate = useNavigate();
  const { hasRole } = useAuth();

  const actions = [
    {
      title: "Invite Users",
      description: "Create username-based invitations",
      icon: Mail,
      action: () => navigate("/admin/invitations"),
      roles: ["admin", "principal"],
    },
    {
      title: "Manage Subjects",
      description: "Configure subject catalog",
      icon: BookOpen,
      action: () => navigate("/admin/subjects"),
      roles: ["admin", "principal"],
    },
    {
      title: "View Subscription",
      description: "Manage your plan and usage",
      icon: DollarSign,
      action: () => navigate("/settings/subscription"),
      roles: ["admin", "principal", "school_admin"],
    },
    {
      title: "Add Students",
      description: "Enroll new students",
      icon: Users,
      action: () => navigate("/students"),
      roles: ["admin", "principal"],
    },
    {
      title: "View Calendar",
      description: "Check upcoming events",
      icon: Calendar,
      action: () => navigate("/calendar"),
      roles: ["admin", "principal", "teacher"],
    },
  ];

  const visibleActions = actions.filter((action) =>
    action.roles.some((role) => hasRole(role))
  );

  if (visibleActions.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Quick Actions</CardTitle>
        <CardDescription>Commonly used features for quick access</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleActions.map((action) => (
            <Button
              key={action.title}
              variant="outline"
              className="h-auto flex-col items-start gap-2 p-4"
              onClick={action.action}
            >
              <div className="flex items-center gap-2 w-full">
                <action.icon className="h-5 w-5" />
                <span className="font-semibold">{action.title}</span>
              </div>
              <span className="text-xs text-muted-foreground text-left">
                {action.description}
              </span>
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
