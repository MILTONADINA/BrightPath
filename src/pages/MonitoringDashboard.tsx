import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Activity, AlertCircle, Flag, Bell } from "lucide-react";
import { SystemHealthDashboard } from "@/components/monitoring/SystemHealthDashboard";
import { ErrorLogsTable } from "@/components/monitoring/ErrorLogsTable";
import { FeatureFlagsManager } from "@/components/monitoring/FeatureFlagsManager";
import { SystemNotificationsList } from "@/components/monitoring/SystemNotificationsList";

export default function MonitoringDashboard() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-7xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Activity className="h-8 w-8" />
          System Monitoring
        </h1>
        <p className="text-muted-foreground mt-2">
          Monitor system health, errors, feature flags, and notifications
        </p>
      </div>

      <Tabs defaultValue="health" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="health">
            <Activity className="h-4 w-4 mr-2" />
            Health
          </TabsTrigger>
          <TabsTrigger value="errors">
            <AlertCircle className="h-4 w-4 mr-2" />
            Errors
          </TabsTrigger>
          <TabsTrigger value="flags">
            <Flag className="h-4 w-4 mr-2" />
            Feature Flags
          </TabsTrigger>
          <TabsTrigger value="notifications">
            <Bell className="h-4 w-4 mr-2" />
            Notifications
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
      </Tabs>
    </div>
  );
}
