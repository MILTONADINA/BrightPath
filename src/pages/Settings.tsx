import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import BusinessIcon from "@mui/icons-material/Business";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DescriptionIcon from "@mui/icons-material/Description";
import InventoryIcon from "@mui/icons-material/Inventory";
import LockIcon from "@mui/icons-material/Lock";
import ManageAccountsIcon from "@mui/icons-material/ManageAccounts";
import NotificationsIcon from "@mui/icons-material/Notifications";
import PersonIcon from "@mui/icons-material/Person";
import SecurityIcon from "@mui/icons-material/Security";
import SettingsIcon from "@mui/icons-material/Settings";
import StorageIcon from "@mui/icons-material/Storage";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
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
import { FeatureGate } from "@/components/ui/FeatureGate";
import { useAuth } from "@/contexts/AuthContext";
import { useState } from "react";
import { useResponsive } from "@/hooks/useResponsive";

const SettingsPage = () => {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState("plan");
  const { isMobile, isTablet } = useResponsive();

  return (
    <div className="space-y-6 sm:space-y-6 px-2 md:px-0">
        {/* Header */}
        <div className="space-y-3 sm:space-y-2">
          <h1 className="text-4xl sm:text-3xl md:text-4xl font-bold">Settings & Configuration</h1>
          <p className="text-lg sm:text-base text-muted-foreground">
            Manage your school settings, user preferences, and system configuration
          </p>
        </div>

        {/* Quick Settings Cards */}
        <div className="grid gap-5 sm:gap-4 grid-cols-2 lg:grid-cols-4">
          <Card
            className="cursor-pointer transition-all hover:shadow-lg active:scale-95 hover:border-primary touch-manipulation min-h-[130px] sm:min-h-[100px]"
            onClick={() => setActiveTab("school")}
          >
            <CardHeader className="pb-3 sm:pb-3 p-5 sm:p-4 md:p-6">
              <div className="flex items-center gap-3 sm:gap-2">
                <BusinessIcon className="h-8 w-8 sm:h-4 sm:w-4 md:h-5 md:w-5 text-primary" />
                <p className="text-base sm:text-xs text-muted-foreground">School</p>
              </div>
            </CardHeader>
            <CardContent className="p-5 pt-0 sm:p-4 sm:pt-0 md:p-6 md:pt-0">
              <p className="text-2xl sm:text-xl md:text-2xl font-bold">Settings</p>
            </CardContent>
          </Card>
          <Card
            className="cursor-pointer transition-all hover:shadow-lg active:scale-95 hover:border-primary touch-manipulation min-h-[130px] sm:min-h-[100px]"
            onClick={() => setActiveTab("user")}
          >
            <CardHeader className="pb-3 sm:pb-3 p-5 sm:p-4 md:p-6">
              <div className="flex items-center gap-3 sm:gap-2">
                <PersonIcon className="h-8 w-8 sm:h-4 sm:w-4 md:h-5 md:w-5 text-success" />
                <p className="text-base sm:text-xs text-muted-foreground">Profile</p>
              </div>
            </CardHeader>
            <CardContent className="p-5 pt-0 sm:p-4 sm:pt-0 md:p-6 md:pt-0">
              <p className="text-2xl sm:text-xl md:text-2xl font-bold">User</p>
            </CardContent>
          </Card>
          <Card
            className="cursor-pointer transition-all hover:shadow-lg active:scale-95 hover:border-primary touch-manipulation min-h-[130px] sm:min-h-[100px]"
            onClick={() => setActiveTab("notifications")}
          >
            <CardHeader className="pb-3 sm:pb-3 p-5 sm:p-4 md:p-6">
              <div className="flex items-center gap-3 sm:gap-2">
                <NotificationsIcon className="h-8 w-8 sm:h-4 sm:w-4 md:h-5 md:w-5 text-warning" />
                <p className="text-base sm:text-xs text-muted-foreground">Notifications</p>
              </div>
            </CardHeader>
            <CardContent className="p-5 pt-0 sm:p-4 sm:pt-0 md:p-6 md:pt-0">
              <p className="text-2xl sm:text-xl md:text-2xl font-bold">Alerts</p>
            </CardContent>
          </Card>
          <Card
            className="cursor-pointer transition-all hover:shadow-lg active:scale-95 hover:border-primary touch-manipulation min-h-[130px] sm:min-h-[100px]"
            onClick={() => setActiveTab("security")}
          >
            <CardHeader className="pb-3 sm:pb-3 p-5 sm:p-4 md:p-6">
              <div className="flex items-center gap-3 sm:gap-2">
                <SecurityIcon className="h-8 w-8 sm:h-4 sm:w-4 md:h-5 md:w-5 text-blue-500" />
                <p className="text-base sm:text-xs text-muted-foreground">Security</p>
              </div>
            </CardHeader>
            <CardContent className="p-5 pt-0 sm:p-4 sm:pt-0 md:p-6 md:pt-0">
              <p className="text-2xl sm:text-xl md:text-2xl font-bold">Privacy</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6 sm:space-y-6">
          <div className="relative">
            {/* Fade indicators for scrollability */}
            <div className="absolute left-0 top-0 bottom-0 w-10 sm:w-8 bg-gradient-to-r from-background to-transparent z-10 pointer-events-none rounded-l-lg md:hidden" />
            <div className="absolute right-0 top-0 bottom-0 w-10 sm:w-8 bg-gradient-to-l from-background to-transparent z-10 pointer-events-none rounded-r-lg md:hidden" />

            <ScrollArea className="w-full rounded-lg">
              <TabsList className="inline-flex w-max md:w-auto justify-start gap-2 sm:gap-1 p-2 sm:p-1">
              <TabsTrigger value="plan" className="text-base sm:text-sm min-h-[52px] sm:min-h-[36px] px-5 sm:px-3 touch-manipulation">
                <InventoryIcon className="mr-2 md:mr-2 h-6 w-6 sm:h-3 sm:w-3 md:h-4 md:w-4" />
                <span className="hidden sm:inline">Plan & Usage</span>
                <span className="sm:hidden">Plan</span>
              </TabsTrigger>
              <TabsTrigger value="school" className="text-base sm:text-sm min-h-[52px] sm:min-h-[36px] px-5 sm:px-3 touch-manipulation">
                <BusinessIcon className="mr-2 md:mr-2 h-6 w-6 sm:h-3 sm:w-3 md:h-4 md:w-4" />
                <span className="hidden sm:inline">School Settings</span>
                <span className="sm:hidden">School</span>
              </TabsTrigger>
              <TabsTrigger value="user" className="text-base sm:text-sm min-h-[52px] sm:min-h-[36px] px-5 sm:px-3 touch-manipulation">
                <PersonIcon className="mr-2 md:mr-2 h-6 w-6 sm:h-3 sm:w-3 md:h-4 md:w-4" />
                <span className="hidden sm:inline">User Profile</span>
                <span className="sm:hidden">User</span>
              </TabsTrigger>
              <TabsTrigger value="notifications" className="text-base sm:text-sm min-h-[52px] sm:min-h-[36px] px-5 sm:px-3 touch-manipulation">
                <NotificationsIcon className="mr-2 md:mr-2 h-6 w-6 sm:h-3 sm:w-3 md:h-4 md:w-4" />
                <span className="hidden sm:inline">Notifications</span>
                <span className="sm:hidden">Alerts</span>
              </TabsTrigger>
              <TabsTrigger value="security" className="text-base sm:text-sm min-h-[52px] sm:min-h-[36px] px-5 sm:px-3 touch-manipulation">
                <SecurityIcon className="mr-2 md:mr-2 h-6 w-6 sm:h-3 sm:w-3 md:h-4 md:w-4" />
                Security
              </TabsTrigger>
              <TabsTrigger value="integrations" className="text-base sm:text-sm min-h-[52px] sm:min-h-[36px] px-5 sm:px-3 touch-manipulation">Integrations</TabsTrigger>
              <TabsTrigger value="monitoring" className="text-base sm:text-sm min-h-[52px] sm:min-h-[36px] px-5 sm:px-3 touch-manipulation">Monitoring</TabsTrigger>
              <TabsTrigger value="backup" className="text-base sm:text-sm min-h-[52px] sm:min-h-[36px] px-5 sm:px-3 touch-manipulation">
                <span className="hidden sm:inline">Backup & Restore</span>
                <span className="sm:hidden">Backup</span>
              </TabsTrigger>
              <TabsTrigger value="audit" className="text-base sm:text-sm min-h-[52px] sm:min-h-[36px] px-5 sm:px-3 touch-manipulation">
                <span className="hidden sm:inline">Audit Log</span>
                <span className="sm:hidden">Audit</span>
              </TabsTrigger>
              <TabsTrigger value="channels" className="text-base sm:text-sm min-h-[52px] sm:min-h-[36px] px-5 sm:px-3 touch-manipulation">
                <span className="hidden sm:inline">Notification Channels</span>
                <span className="sm:hidden">Channels</span>
              </TabsTrigger>
              <TabsTrigger value="privacy" className="text-sm sm:text-sm min-h-[44px] sm:min-h-[36px] px-4 sm:px-3 touch-manipulation">
                <span className="hidden sm:inline">Data Privacy</span>
                <span className="sm:hidden">Privacy</span>
              </TabsTrigger>
              <FeatureGate permission="request_principal_transfer">
                <TabsTrigger value="ownership" className="text-sm sm:text-sm min-h-[44px] sm:min-h-[36px] px-4 sm:px-3 touch-manipulation">Ownership</TabsTrigger>
              </FeatureGate>
              <FeatureGate permission="manage_system_settings">
                <TabsTrigger value="validation" className="text-sm sm:text-sm min-h-[44px] sm:min-h-[36px] px-4 sm:px-3 touch-manipulation">
                  <span className="hidden sm:inline">Validation Rules</span>
                  <span className="sm:hidden">Validation</span>
                </TabsTrigger>
              </FeatureGate>
            </TabsList>
            <ScrollBar orientation="horizontal" className="h-4 sm:h-2.5 md:h-2" />
          </ScrollArea>
          </div>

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
            <div className="space-y-5 sm:space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-xl sm:text-xl">Appearance</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-base sm:text-base">Theme</p>
                      <p className="text-base sm:text-sm text-muted-foreground">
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
              <FeatureGate permission="manage_system_settings">
                <GDPRTools />
              </FeatureGate>
            </div>
          </TabsContent>

          <FeatureGate permission="request_principal_transfer">
            <TabsContent value="ownership">
              <PrincipalTransferSection />
            </TabsContent>
          </FeatureGate>

          <FeatureGate permission="manage_system_settings">
            <TabsContent value="validation">
              <ValidationSettings />
            </TabsContent>
          </FeatureGate>
        </Tabs>
    </div>
  );
};

export default SettingsPage;
