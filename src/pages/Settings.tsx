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
import Box from "@mui/material/Box";

const SettingsPage = () => {
  const { profile } = useAuth();
  const [activeTab, setActiveTab] = useState("plan");
  const { isMobile, isTablet } = useResponsive();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, px: { xs: 1, md: 0 } }}>
        {/* Header */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1 } }}>
          <Box component="h1" sx={{ fontSize: { md: '2.25rem' }, fontWeight: 700 }}>Settings & Configuration</Box>
          <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary' }}>
            Manage your school settings, user preferences, and system configuration
          </Box>
        </Box>

        {/* Quick Settings Cards */}
        <Box sx={{ display: 'grid', gap: { xs: 2.5, sm: 2 }, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, 1fr)' } }}>
          <Card
            className="hover:shadow-lg active:scale-95 hover:border-primary" sx={{ cursor: 'pointer', transition: 'all 150ms', minHeight: { sm: '100px' } }}
            onClick={() => setActiveTab("school")}
          >
            <CardHeader sx={{ pb: { sm: 1.5 }, p: { md: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
                <BusinessIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'primary.main' }} />
                <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>School</Box>
              </Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700 }}>Settings</Box>
            </CardContent>
          </Card>
          <Card
            className="hover:shadow-lg active:scale-95 hover:border-primary" sx={{ cursor: 'pointer', transition: 'all 150ms', minHeight: { sm: '100px' } }}
            onClick={() => setActiveTab("user")}
          >
            <CardHeader sx={{ pb: { sm: 1.5 }, p: { md: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
                <PersonIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'success.main' }} />
                <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>Profile</Box>
              </Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700 }}>User</Box>
            </CardContent>
          </Card>
          <Card
            className="hover:shadow-lg active:scale-95 hover:border-primary" sx={{ cursor: 'pointer', transition: 'all 150ms', minHeight: { sm: '100px' } }}
            onClick={() => setActiveTab("notifications")}
          >
            <CardHeader sx={{ pb: { sm: 1.5 }, p: { md: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
                <NotificationsIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'warning.main' }} />
                <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>Notifications</Box>
              </Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700 }}>Alerts</Box>
            </CardContent>
          </Card>
          <Card
            className="hover:shadow-lg active:scale-95 hover:border-primary" sx={{ cursor: 'pointer', transition: 'all 150ms', minHeight: { sm: '100px' } }}
            onClick={() => setActiveTab("security")}
          >
            <CardHeader sx={{ pb: { sm: 1.5 }, p: { md: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
                <SecurityIcon sx={{ height: { md: 20 }, width: { md: 20 }, color: 'primary.main' }} />
                <Box component="p" sx={{ fontSize: { sm: '0.75rem' }, color: 'text.secondary' }}>Security</Box>
              </Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700 }}>Privacy</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 3 } }}>
          <Box sx={{ position: 'relative' }}>
            {/* Fade indicators for scrollability */}
            <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: { xs: '40px', sm: 32 }, zIndex: 10, pointerEvents: 'none', display: { md: 'none' }, background: 'linear-gradient(to right, var(--background), transparent)', borderRadius: '4px 0 0 4px' }}/>
            <Box sx={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: { xs: '40px', sm: 32 }, zIndex: 10, pointerEvents: 'none', display: { md: 'none' }, background: 'linear-gradient(to left, var(--background), transparent)', borderRadius: '0 4px 4px 0' }}/>

            <ScrollArea sx={{ width: '100%', borderRadius: 2 }}>
              <TabsList sx={{ display: 'inline-flex', width: { md: 'auto' }, justifyContent: 'flex-start', gap: { sm: 0.5 }, p: { sm: 0.5 } }}>
              <TabsTrigger value="plan" sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '36px' }, px: { sm: 1.5 } }}>
                <InventoryIcon sx={{ mr: { md: 1 }, height: { md: 16 }, width: { md: 16 } }} />
                <Box component="span" sx={{ display: { sm: 'inline' } }}>Plan & Usage</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>Plan</Box>
              </TabsTrigger>
              <TabsTrigger value="school" sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '36px' }, px: { sm: 1.5 } }}>
                <BusinessIcon sx={{ mr: { md: 1 }, height: { md: 16 }, width: { md: 16 } }} />
                <Box component="span" sx={{ display: { sm: 'inline' } }}>School Settings</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>School</Box>
              </TabsTrigger>
              <TabsTrigger value="user" sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '36px' }, px: { sm: 1.5 } }}>
                <PersonIcon sx={{ mr: { md: 1 }, height: { md: 16 }, width: { md: 16 } }} />
                <Box component="span" sx={{ display: { sm: 'inline' } }}>User Profile</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>User</Box>
              </TabsTrigger>
              <TabsTrigger value="notifications" sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '36px' }, px: { sm: 1.5 } }}>
                <NotificationsIcon sx={{ mr: { md: 1 }, height: { md: 16 }, width: { md: 16 } }} />
                <Box component="span" sx={{ display: { sm: 'inline' } }}>Notifications</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>Alerts</Box>
              </TabsTrigger>
              <TabsTrigger value="security" sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '36px' }, px: { sm: 1.5 } }}>
                <SecurityIcon sx={{ mr: { md: 1 }, height: { md: 16 }, width: { md: 16 } }} />
                Security
              </TabsTrigger>
              <TabsTrigger value="integrations" sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '36px' }, px: { sm: 1.5 } }}>Integrations</TabsTrigger>
              <TabsTrigger value="monitoring" sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '36px' }, px: { sm: 1.5 } }}>Monitoring</TabsTrigger>
              <TabsTrigger value="backup" sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '36px' }, px: { sm: 1.5 } }}>
                <Box component="span" sx={{ display: { sm: 'inline' } }}>Backup & Restore</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>Backup</Box>
              </TabsTrigger>
              <TabsTrigger value="audit" sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '36px' }, px: { sm: 1.5 } }}>
                <Box component="span" sx={{ display: { sm: 'inline' } }}>Audit Log</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>Audit</Box>
              </TabsTrigger>
              <TabsTrigger value="channels" sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '36px' }, px: { sm: 1.5 } }}>
                <Box component="span" sx={{ display: { sm: 'inline' } }}>Notification Channels</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>Channels</Box>
              </TabsTrigger>
              <TabsTrigger value="privacy" sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '36px' }, px: { sm: 1.5 } }}>
                <Box component="span" sx={{ display: { sm: 'inline' } }}>Data Privacy</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>Privacy</Box>
              </TabsTrigger>
              <FeatureGate permission="request_principal_transfer">
                <TabsTrigger value="ownership" sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '36px' }, px: { sm: 1.5 } }}>Ownership</TabsTrigger>
              </FeatureGate>
              <FeatureGate permission="manage_system_settings">
                <TabsTrigger value="validation" sx={{ fontSize: { sm: '0.875rem' }, minHeight: { sm: '36px' }, px: { sm: 1.5 } }}>
                  <Box component="span" sx={{ display: { sm: 'inline' } }}>Validation Rules</Box>
                  <Box component="span" sx={{ display: { sm: 'none' } }}>Validation</Box>
                </TabsTrigger>
              </FeatureGate>
            </TabsList>
            <ScrollBar orientation="horizontal" sx={{ height: { md: 8 } }} />
          </ScrollArea>
          </Box>

          <TabsContent value="plan">
            <PlanSettings />
          </TabsContent>

          <TabsContent value="school">
            {profile?.tenant_id && <CountrySettingsCard tenantId={profile.tenant_id} />}
            <Box sx={{ mt: 2 }}>
              <SchoolSettings />
            </Box>
            <Box sx={{ mt: 2 }}>
              <UserGuideSection />
            </Box>
          </TabsContent>

          <TabsContent value="user">
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 2.5, sm: 3 } }}>
              <Card>
                <CardHeader>
                  <CardTitle sx={{ fontSize: { sm: '1.25rem' } }}>Appearance</CardTitle>
                </CardHeader>
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div>
                      <Box component="p" sx={{ fontWeight: 500, fontSize: { sm: '1rem' } }}>Theme</Box>
                      <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' }}>
                        Choose your preferred color theme
                      </Box>
                    </div>
                    <ThemeToggle />
                  </Box>
                </CardContent>
              </Card>
              <UserSettings />
            </Box>
          </TabsContent>

          <TabsContent value="notifications">
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <CommunicationSandboxToggle />
              <NotificationSettings />
            </Box>
          </TabsContent>

          <TabsContent value="security">
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <SecuritySettings />
              <SessionManagement />
            </Box>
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
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
              <DataPrivacy />
              <FeatureGate permission="manage_system_settings">
                <GDPRTools />
              </FeatureGate>
            </Box>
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
    </Box>
  );
};

export default SettingsPage;
