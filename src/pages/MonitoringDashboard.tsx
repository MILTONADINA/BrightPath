import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import ErrorIcon from "@mui/icons-material/Error";
import FlagIcon from "@mui/icons-material/Flag";
import NotificationsIcon from "@mui/icons-material/Notifications";
import TimelineIcon from "@mui/icons-material/Timeline";
import { SystemHealthDashboard } from "@/components/monitoring/SystemHealthDashboard";
import { ErrorLogsTable } from "@/components/monitoring/ErrorLogsTable";
import { FeatureFlagsManager } from "@/components/monitoring/FeatureFlagsManager";
import { SystemNotificationsList } from "@/components/monitoring/SystemNotificationsList";
import { CostMonitoringDashboard } from "@/components/admin/CostMonitoringDashboard";
import Box from "@mui/material/Box";

export default function MonitoringDashboard() {
  return (
    <Box data-testid="monitoring-dashboard-root" sx={{ px: { sm: 2 }, py: { sm: 4 } ,  maxWidth: '80rem', mx: 'auto', px: 3, py: 5 }}>
      <Box sx={{ mb: { sm: 3 } ,  mb: 4 }}>
        <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700, display: 'flex', alignItems: 'center', gap: { sm: 1 } }}>
          <TimelineIcon sx={{ height: { sm: 32 }, width: { sm: 32 } }} />
          System Monitoring
        </Box>
        <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 1 } }}>
          Monitor system health, errors, feature flags, notifications, and costs
        </Box>
      </Box>

      <Tabs defaultValue="health" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 3 } }}>
        <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: { sm: 'repeat(5, 1fr)' }, gap: { sm: 0 }, height: { sm: 40 } }}>
          <TabsTrigger value="health" sx={{ minHeight: { sm: '36px' }, fontSize: { sm: '0.875rem' }, flexDirection: { sm: 'row' }, gap: { sm: 0 } }}>
            <TimelineIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: { sm: 1 } }} />
            <span>Health</span>
          </TabsTrigger>
          <TabsTrigger value="errors" sx={{ minHeight: { sm: '36px' }, fontSize: { sm: '0.875rem' }, flexDirection: { sm: 'row' }, gap: { sm: 0 } }}>
            <ErrorIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: { sm: 1 } }} />
            <span>Errors</span>
          </TabsTrigger>
          <TabsTrigger value="flags" sx={{ minHeight: { sm: '36px' }, fontSize: { sm: '0.875rem' }, flexDirection: { sm: 'row' }, gap: { sm: 0 } }}>
            <FlagIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: { sm: 1 } }} />
            <span>Feature Flags</span>
          </TabsTrigger>
          <TabsTrigger value="notifications" sx={{ minHeight: { sm: '36px' }, fontSize: { sm: '0.875rem' }, flexDirection: { sm: 'row' }, gap: { sm: 0 } }}>
            <NotificationsIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: { sm: 1 } }} />
            <span>Notifications</span>
          </TabsTrigger>
          <TabsTrigger value="cost" sx={{ minHeight: { sm: '36px' }, fontSize: { sm: '0.875rem' }, flexDirection: { sm: 'row' }, gap: { sm: 0 } }}>
            <AttachMoneyIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: { sm: 1 } }} />
            <span>Cost</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="health">
          <SystemHealthDashboard />
        </TabsContent>

        <TabsContent value="errors">
          <ErrorLogsTable />
        </TabsContent>

        <TabsContent value="flags">
          <FeatureFlagsManager />
        </TabsContent>

        <TabsContent value="notifications">
          <SystemNotificationsList />
        </TabsContent>

        <TabsContent value="cost">
          <CostMonitoringDashboard />
        </TabsContent>
      </Tabs>
    </Box>
  );
}
