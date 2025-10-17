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
import { MonitoringSettings } from "@/components/settings/MonitoringSettings";
import { IntegrationSettings } from "@/components/settings/IntegrationSettings";
import { PlanSettings } from "@/components/settings/PlanSettings";
import { CountrySettingsCard } from "@/components/settings/CountrySettingsCard";
import { UserGuideSection } from "@/components/settings/UserGuideSection";
import { ThemeToggle } from "@/components/theme-toggle";
import { Settings, User, Bell, Shield, Building2, CheckCircle, UserCog, Database, FileText, Lock, Package } from "lucide-react";
import { ProtectedFeature } from "@/lib/rbac";
import { useAuth } from "@/contexts/AuthContext";
import { useState } from "react";

const SettingsPage = () => {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState("plan");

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
          <Card 
            className="cursor-pointer transition-all hover:shadow-lg hover:scale-105 hover:border-primary"
            onClick={() => setActiveTab("school")}
          >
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
          <Card 
            className="cursor-pointer transition-all hover:shadow-lg hover:scale-105 hover:border-primary"
            onClick={() => setActiveTab("user")}
          >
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
          <Card 
            className="cursor-pointer transition-all hover:shadow-lg hover:scale-105 hover:border-primary"
            onClick={() => setActiveTab("notifications")}
          >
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
          <Card 
            className="cursor-pointer transition-all hover:shadow-lg hover:scale-105 hover:border-primary"
            onClick={() => setActiveTab("security")}
          >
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
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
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
            {profile?.tenant_id && <CountrySettingsCard tenantId={profile.tenant_id} />}
            <div className="mt-4">
              <SchoolSettings />
            </div>
            <div className="mt-4">
              <UserGuideSection />
            </div>
          </TabsContent>

          <TabsContent value="user">
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Appearance</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Theme</p>
                      <p className="text-sm text-muted-foreground">
                        Choose your preferred color theme
                      </p>
                    </div>
                    <ThemeToggle />
                  </div>
                </CardContent>
              </Card>
              <UserSettings />
            </div>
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
            <div className="space-y-6">
              <DataPrivacy />
              <ProtectedFeature permission="manage_system_settings">
                <GDPRTools />
              </ProtectedFeature>
            </div>
          </TabsContent>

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
