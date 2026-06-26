import { useState } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BusinessIcon from "@mui/icons-material/Business";
import DescriptionIcon from "@mui/icons-material/Description";
import PeopleIcon from "@mui/icons-material/People";
import SettingsIcon from "@mui/icons-material/Settings";
import TimelineIcon from "@mui/icons-material/Timeline";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { OrganizationsTab } from "@/components/owner/OrganizationsTab";
import { OwnerQuickStats } from "@/components/owner/OwnerQuickStats";
import { PlanTemplatesTab } from "@/components/owner/PlanTemplatesTab";
import { BillingTab } from "@/components/owner/BillingTab";
import { SubscriptionBillingTab } from "@/components/owner/SubscriptionBillingTab";
import { UsageTab } from "@/components/owner/UsageTab";
import { RequestsTab } from "@/components/owner/RequestsTab";
import { UsageOverageManager } from "@/components/owner/billing/UsageOverageManager";
import { TestAccountsTab } from "@/components/owner/TestAccountsTab";
import Box from "@mui/material/Box";

export default function OwnerConsole() {
  const [activeTab, setActiveTab] = useState("organizations");

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 4, sm: 3 } }}>
        <div>
          <Box component="h1" sx={{ fontSize: { md: '2.25rem' }, fontWeight: 700, letterSpacing: '-0.025em' }}>Organization Owner Console</Box>
          <Box component="p" sx={{ color: 'text.secondary', fontSize: { md: '1.125rem' }, mt: { md: 1 } }}>
            Manage your school network, organizations, billing, and subscriptions
          </Box>
        </div>

        {/* Owner Access Notice */}
        <Card sx={{ borderLeft: '4px solid', borderLeftColor: 'primary.main', bgcolor: 'primary.50' }}>
          <CardHeader>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { sm: '1.125rem' } }}>
              <BusinessIcon sx={{ height: { sm: 20 }, width: { sm: 20 } }} />
              Organization Owner Access
            </CardTitle>
            <CardDescription sx={{ fontSize: { sm: '1rem' } }}>
              You have full access to organization-level features. This includes managing organizations,
              schools in your network, billing, plans, and subscriptions. You do not have direct access
              to school-specific operations like students, grades, attendance, or teacher tools.
            </CardDescription>
          </CardHeader>
        </Card>

        {/* Quick Stats — wired to real backend data (no hardcoded values) */}
        <OwnerQuickStats />

        {/* Main Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(7, 1fr)', gap: { md: 0.5 }, height: { md: 40 }, p: { md: 0.5 } }}>
            <TabsTrigger value="organizations" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1 } }}>
              <BusinessIcon sx={{ height: { md: 16 }, width: { md: 16 }, mr: { md: 1 } }} />
              <Box component="span" sx={{ display: { lg: 'inline' } }}>Organizations</Box>
              <Box component="span" sx={{ display: { lg: 'none' } }}>Orgs</Box>
            </TabsTrigger>
            <TabsTrigger value="plans" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1 } }}>
              <DescriptionIcon sx={{ height: { md: 16 }, width: { md: 16 }, mr: { md: 1 } }} />
              Plans
            </TabsTrigger>
            <TabsTrigger value="billing" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1 } }}>
              <AttachMoneyIcon sx={{ height: { md: 16 }, width: { md: 16 }, mr: { md: 1 } }} />
              <Box component="span" sx={{ display: { lg: 'inline' } }}>Billing</Box>
              <Box component="span" sx={{ display: { lg: 'none' } }}>Bill</Box>
            </TabsTrigger>
            <TabsTrigger value="subscriptions" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1 } }}>
              <AttachMoneyIcon sx={{ height: { md: 16 }, width: { md: 16 }, mr: { md: 1 } }} />
              <Box component="span" sx={{ display: { lg: 'inline' } }}>Subscriptions</Box>
              <Box component="span" sx={{ display: { lg: 'none' } }}>Subs</Box>
            </TabsTrigger>
            <TabsTrigger value="usage" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1 } }}>
              <TimelineIcon sx={{ height: { md: 16 }, width: { md: 16 }, mr: { md: 1 } }} />
              Usage
            </TabsTrigger>
            <TabsTrigger value="requests" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1 } }}>
              <PeopleIcon sx={{ height: { md: 16 }, width: { md: 16 }, mr: { md: 1 } }} />
              <Box component="span" sx={{ display: { lg: 'inline' } }}>Requests</Box>
              <Box component="span" sx={{ display: { lg: 'none' } }}>Reqs</Box>
            </TabsTrigger>
            <TabsTrigger value="test-accounts" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1 } }}>
              <SettingsIcon sx={{ height: { md: 16 }, width: { md: 16 }, mr: { md: 1 } }} />
              <Box component="span" sx={{ display: { lg: 'inline' } }}>Test Accounts</Box>
              <Box component="span" sx={{ display: { lg: 'none' } }}>Test</Box>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="organizations" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
            <OrganizationsTab />
          </TabsContent>

          <TabsContent value="plans" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
            <PlanTemplatesTab />
          </TabsContent>

          <TabsContent value="billing" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
            <BillingTab />
          </TabsContent>

          <TabsContent value="subscriptions" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
            <SubscriptionBillingTab />
          </TabsContent>

          <TabsContent value="usage" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
            <UsageTab />
            <UsageOverageManager />
          </TabsContent>

          <TabsContent value="requests" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
            <RequestsTab />
          </TabsContent>

          <TabsContent value="test-accounts" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
            <TestAccountsTab />
          </TabsContent>
        </Tabs>
      </Box>
    </DashboardLayout>
  );
}
