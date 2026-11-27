/**
 * Quick Actions Component
 * Provides quick access to common actions
 */

import React from "react";
import Box from "@mui/material/Box";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import MailIcon from "@mui/icons-material/Mail";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import PeopleIcon from "@mui/icons-material/People";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

export const QuickActions = React.memo(function QuickActions() {
  const navigate = useNavigate();
  const { hasRole } = useAuth();

  const actions = [
    { title: "Invite Users", description: "Create username-based invitations", icon: MailIcon, action: () => { void navigate("/admin/users-roles"); /* router handles navigation */ }, roles: ["admin", "principal"] },
    { title: "Manage Subjects", description: "Configure subject catalog", icon: MenuBookIcon, action: () => { void navigate("/admin/subjects"); /* router handles navigation */ }, roles: ["admin", "principal"] },
    { title: "View Subscription", description: "Manage your plan and usage", icon: AttachMoneyIcon, action: () => { void navigate("/settings/subscription"); /* router handles navigation */ }, roles: ["admin", "principal", "school_admin"] },
    { title: "Add Students", description: "Enroll new students", icon: PeopleIcon, action: () => { void navigate("/students"); /* router handles navigation */ }, roles: ["admin", "principal"] },
    { title: "View Calendar", description: "Check upcoming events", icon: CalendarTodayIcon, action: () => { void navigate("/calendar"); /* router handles navigation */ }, roles: ["admin", "principal", "teacher"] },
  ];

  const visibleActions = actions.filter((action) => action.roles.some((role) => hasRole(role)));

  if (visibleActions.length === 0) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle sx={{ fontSize: { sm: '1.5rem' } }}>Quick Actions</CardTitle>
        <CardDescription sx={{ fontSize: { sm: '1rem' } }}>Commonly used features for quick access</CardDescription>
      </CardHeader>
      <CardContent>
        <Box sx={{ display: 'grid', gap: { xs: 2.5, sm: 2 }, gridTemplateColumns: { md: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' } }}>
          {visibleActions.map((action) => (
            <Button
              key={action.title}
              variant="outline"
              sx={{ height: 'auto', minHeight: { sm: '88px' }, flexDirection: 'column', alignItems: 'flex-start', gap: { sm: 1.5 }, p: { sm: 2.5 }, touchAction: 'manipulation' }}
              onClick={action.action}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 2, sm: 1.5 }, width: '100%' }}>
                <action.icon sx={{ height: { xs: '1.75rem', sm: '1.5rem' }, width: { xs: '1.75rem', sm: '1.5rem' } }} />
                <Box component="span" sx={{ fontWeight: 600, fontSize: { xs: '1.125rem', sm: '1rem' } }}>{action.title}</Box>
              </Box>
              <Box component="span" sx={{ fontSize: { xs: '1rem', sm: '0.875rem' }, color: 'text.secondary', textAlign: 'left' }}>
                {action.description}
              </Box>
            </Button>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
});
