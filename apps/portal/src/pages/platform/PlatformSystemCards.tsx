import Box from "@mui/material/Box";
import BarChartIcon from "@mui/icons-material/BarChart";
import DescriptionIcon from "@mui/icons-material/Description";
import ErrorIcon from "@mui/icons-material/Error";
import SettingsIcon from "@mui/icons-material/Settings";
import TimelineIcon from "@mui/icons-material/Timeline";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface PlatformSystemCardsProps {
  onNavigate: (path: string) => void;
}

export function PlatformSystemCards({ onNavigate }: PlatformSystemCardsProps) {
  return (
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
      <Card>
        <CardHeader>
          <CardTitle>System Configuration</CardTitle>
          <CardDescription>Platform settings and feature flags</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {[
              { icon: SettingsIcon, label: "Feature Flags", path: "/platform-admin/feature-flags" },
              { icon: TimelineIcon, label: "Rate Limits", path: "/platform-admin/rate-limits" },
              { icon: ErrorIcon, label: "Maintenance Mode", path: "/platform-admin/maintenance" },
              { icon: DescriptionIcon, label: "Global Announcements", path: "/platform-admin/announcements" },
            ].map((item) => (
              <Button key={item.label} variant="outline" sx={{ width: '100%', justifyContent: 'flex-start' }}
                onClick={() => onNavigate(item.path)}>
                <item.icon sx={{ height: 16, width: 16, mr: 1 }} />{item.label}
              </Button>
            ))}
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Support and Logs</CardTitle>
          <CardDescription>Support tickets and audit logs</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {[
              { icon: DescriptionIcon, label: "Support Tickets", path: "/platform/support" },
              { icon: BarChartIcon, label: "Audit Logs", path: "/platform/audit-logs" },
              { icon: ErrorIcon, label: "Error Monitoring", path: "/platform/errors" },
            ].map((item) => (
              <Button key={item.label} variant="outline" sx={{ width: '100%', justifyContent: 'flex-start' }}
                onClick={() => onNavigate(item.path)}>
                <item.icon sx={{ height: 16, width: 16, mr: 1 }} />{item.label}
              </Button>
            ))}
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
