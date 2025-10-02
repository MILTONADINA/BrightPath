import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SchoolSettings } from "@/components/settings/SchoolSettings";
import { UserSettings } from "@/components/settings/UserSettings";
import { NotificationSettings } from "@/components/settings/NotificationSettings";
import { SecuritySettings } from "@/components/settings/SecuritySettings";
import { ValidationSettings } from "@/components/settings/ValidationSettings";
import { SessionManagement } from "@/components/settings/SessionManagement";
import { PrincipalTransferSection } from "@/components/settings/PrincipalTransferSection";
import { GDPRTools } from "@/components/settings/GDPRTools";
import { BackupSettings } from "@/components/settings/BackupSettings";
import { AuditLog } from "@/components/settings/AuditLog";
import { NotificationChannels } from "@/components/settings/NotificationChannels";
import { DataPrivacy } from "@/components/settings/DataPrivacy";
import { CommunicationSandboxToggle } from "@/components/settings/CommunicationSandboxToggle";
import { DataSettings } from "@/components/settings/DataSettings";
import { MonitoringSettings } from "@/components/settings/MonitoringSettings";
import { IntegrationSettings } from "@/components/settings/IntegrationSettings";
import { PlanSettings } from "@/components/settings/PlanSettings";
import { Settings, User, Bell, Shield, Building2, CheckCircle, UserCog, Database, FileText, Lock, Package } from "lucide-react";
import { ProtectedFeature } from "@/lib/rbac";

const SettingsPage = () => {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold">Settings & Configuration</h1>
          <p className="text-muted-foreground">
            Manage your school settings, user preferences, and system configuration
          </p>
        </div>

        {/* Quick Settings Cards */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                <p className="text-sm text-muted-foreground">School</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">Settings</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-success" />
                <p className="text-sm text-muted-foreground">Profile</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">User</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-warning" />
                <p className="text-sm text-muted-foreground">Notifications</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">Alerts</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-blue-500" />
                <p className="text-sm text-muted-foreground">Security</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">Privacy</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="plan" className="space-y-6">
          <TabsList>
            <TabsTrigger value="plan">
              <Package className="mr-2 h-4 w-4" />
              Plan & Usage
            </TabsTrigger>
            <TabsTrigger value="school">School Settings</TabsTrigger>
            <TabsTrigger value="user">User Profile</TabsTrigger>
            <TabsTrigger value="notifications">Notifications</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
            <TabsTrigger value="integrations">Integrations</TabsTrigger>
            <TabsTrigger value="monitoring">Monitoring</TabsTrigger>
            <TabsTrigger value="backup">Backup & Restore</TabsTrigger>
            <TabsTrigger value="audit">Audit Log</TabsTrigger>
            <TabsTrigger value="channels">Notification Channels</TabsTrigger>
            <TabsTrigger value="privacy">Data Privacy</TabsTrigger>
            <ProtectedFeature permission="manage_system_settings">
              <TabsTrigger value="data">Data</TabsTrigger>
            </ProtectedFeature>
            <ProtectedFeature permission="request_principal_transfer">
              <TabsTrigger value="ownership">Ownership</TabsTrigger>
            </ProtectedFeature>
            <ProtectedFeature permission="manage_system_settings">
              <TabsTrigger value="validation">Validation Rules</TabsTrigger>
            </ProtectedFeature>
          </TabsList>

          <TabsContent value="plan">
            <PlanSettings />
          </TabsContent>

          <TabsContent value="school">
            <SchoolSettings />
          </TabsContent>

          <TabsContent value="user">
            <UserSettings />
          </TabsContent>

          <TabsContent value="notifications">
            <div className="space-y-6">
              <CommunicationSandboxToggle />
              <NotificationSettings />
            </div>
          </TabsContent>

          <TabsContent value="security">
            <div className="space-y-6">
              <SecuritySettings />
              <SessionManagement />
            </div>
          </TabsContent>

          <TabsContent value="integrations">
            <IntegrationSettings />
          </TabsContent>

          <TabsContent value="monitoring">
            <MonitoringSettings />
          </TabsContent>

          <TabsContent value="backup">
            <BackupSettings />
          </TabsContent>

          <TabsContent value="audit">
            <AuditLog />
          </TabsContent>

          <TabsContent value="channels">
            <NotificationChannels />
          </TabsContent>

          <TabsContent value="privacy">
            <DataPrivacy />
          </TabsContent>

          <ProtectedFeature permission="manage_system_settings">
            <TabsContent value="data">
              <div className="space-y-6">
                <DataSettings />
                <GDPRTools />
              </div>
            </TabsContent>
          </ProtectedFeature>

          <ProtectedFeature permission="request_principal_transfer">
            <TabsContent value="ownership">
              <PrincipalTransferSection />
            </TabsContent>
          </ProtectedFeature>

          <ProtectedFeature permission="manage_system_settings">
            <TabsContent value="validation">
              <ValidationSettings />
            </TabsContent>
          </ProtectedFeature>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default SettingsPage;
