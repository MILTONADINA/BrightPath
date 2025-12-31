/**
 * Quick Actions Component
 * Provides quick access to common actions
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import MailIcon from "@mui/icons-material/Mail";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

export function QuickActions() {
  const navigate = useNavigate();
  const { hasRole } = useAuth();

  const actions = [
    {
      title: "Invite Users",
      description: "Create username-based invitations",
      icon: MailIcon,
      action: () => navigate("/admin/invitations"),
      roles: ["admin", "principal"],
    },
    {
      title: "Manage Subjects",
      description: "Configure subject catalog",
      icon: MenuBookIcon,
      action: () => navigate("/admin/subjects"),
      roles: ["admin", "principal"],
    },
    {
      title: "View Subscription",
      description: "Manage your plan and usage",
      icon: AttachMoneyIcon,
      action: () => navigate("/settings/subscription"),
      roles: ["admin", "principal", "school_admin"],
    },
    {
      title: "Add Students",
      description: "Enroll new students",
      icon: PeopleIcon,
      action: () => navigate("/students"),
      roles: ["admin", "principal"],
    },
    {
      title: "View Calendar",
      description: "Check upcoming events",
      icon: CalendarTodayIcon,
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
        <CardTitle className="text-2xl sm:text-2xl">Quick Actions</CardTitle>
        <CardDescription className="text-base sm:text-base">Commonly used features for quick access</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid gap-5 sm:gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleActions.map((action) => (
            <Button
              key={action.title}
              variant="outline"
              className="h-auto min-h-[100px] sm:min-h-[88px] flex-col items-start gap-4 sm:gap-3 p-6 sm:p-5 touch-manipulation"
              onClick={action.action}
            >
              <div className="flex items-center gap-4 sm:gap-3 w-full">
                <action.icon className="h-7 w-7 sm:h-6 sm:w-6" />
                <span className="font-semibold text-lg sm:text-base">{action.title}</span>
              </div>
              <span className="text-base sm:text-sm text-muted-foreground text-left">
                {action.description}
              </span>
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
