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

export default function MonitoringDashboard() {
  return (
    <div data-testid="monitoring-dashboard-root" className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-7xl">
      <div className="mb-8 sm:mb-6">
        <h1 className="text-5xl sm:text-3xl font-bold flex items-center gap-4 sm:gap-2">
          <TimelineIcon className="h-12 w-12 sm:h-8 sm:w-8" />
          System Monitoring
        </h1>
        <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">
          Monitor system health, errors, feature flags, notifications, and costs
        </p>
      </div>

      <Tabs defaultValue="health" className="space-y-8 sm:space-y-6">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-0 h-auto sm:h-10">
          <TabsTrigger value="health" className="touch-manipulation min-h-[56px] sm:min-h-[36px] text-base sm:text-sm flex-col sm:flex-row gap-2 sm:gap-0">
            <TimelineIcon className="h-6 w-6 sm:h-4 sm:w-4 sm:mr-2" />
            <span>Health</span>
          </TabsTrigger>
          <TabsTrigger value="errors" className="touch-manipulation min-h-[56px] sm:min-h-[36px] text-base sm:text-sm flex-col sm:flex-row gap-2 sm:gap-0">
            <ErrorIcon className="h-6 w-6 sm:h-4 sm:w-4 sm:mr-2" />
            <span>Errors</span>
          </TabsTrigger>
          <TabsTrigger value="flags" className="touch-manipulation min-h-[56px] sm:min-h-[36px] text-base sm:text-sm flex-col sm:flex-row gap-2 sm:gap-0">
            <FlagIcon className="h-6 w-6 sm:h-4 sm:w-4 sm:mr-2" />
            <span>Feature Flags</span>
          </TabsTrigger>
          <TabsTrigger value="notifications" className="touch-manipulation min-h-[56px] sm:min-h-[36px] text-base sm:text-sm flex-col sm:flex-row gap-2 sm:gap-0">
            <NotificationsIcon className="h-6 w-6 sm:h-4 sm:w-4 sm:mr-2" />
            <span>Notifications</span>
          </TabsTrigger>
          <TabsTrigger value="cost" className="touch-manipulation min-h-[56px] sm:min-h-[36px] text-base sm:text-sm flex-col sm:flex-row gap-2 sm:gap-0">
            <AttachMoneyIcon className="h-6 w-6 sm:h-4 sm:w-4 sm:mr-2" />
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
    </div>
  );
}
