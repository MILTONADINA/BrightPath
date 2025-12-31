import { useState } from "react";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import BusinessIcon from "@mui/icons-material/Business";
import DescriptionIcon from "@mui/icons-material/Description";
import PeopleIcon from "@mui/icons-material/People";
import SettingsIcon from "@mui/icons-material/Settings";
import TimelineIcon from "@mui/icons-material/Timeline";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { OrganizationsTab } from "@/components/owner/OrganizationsTab";
import { PlanTemplatesTab } from "@/components/owner/PlanTemplatesTab";
import { BillingTab } from "@/components/owner/BillingTab";
import { SubscriptionBillingTab } from "@/components/owner/SubscriptionBillingTab";
import { UsageTab } from "@/components/owner/UsageTab";
import { RequestsTab } from "@/components/owner/RequestsTab";
import { UsageOverageManager } from "@/components/owner/billing/UsageOverageManager";
import { TestAccountsTab } from "@/components/owner/TestAccountsTab";

export default function OwnerConsole() {
  const [activeTab, setActiveTab] = useState("organizations");

  return (
    <DashboardLayout>
      <div className="space-y-8 sm:space-y-6">
        <div>
          <h1 className="text-6xl sm:text-5xl md:text-4xl font-bold tracking-tight">Organization Owner Console</h1>
          <p className="text-muted-foreground text-2xl sm:text-xl md:text-lg mt-4 sm:mt-3 md:mt-2">
            Manage your school network, organizations, billing, and subscriptions
          </p>
        </div>

        {/* Owner Access Notice */}
        <Card className="border-l-4 border-l-primary bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-3 sm:gap-2 text-2xl sm:text-lg">
              <BusinessIcon className="h-8 w-8 sm:h-5 sm:w-5" />
              Organization Owner Access
            </CardTitle>
            <CardDescription className="text-lg sm:text-base">
              You have full access to organization-level features. This includes managing organizations,
              schools in your network, billing, plans, and subscriptions. You do not have direct access
              to school-specific operations like students, grades, attendance, or teacher tools.
            </CardDescription>
          </CardHeader>
        </Card>

        {/* Quick Stats */}
        <div className="grid gap-6 sm:gap-5 md:gap-4 grid-cols-2 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2">
              <CardTitle className="text-xl sm:text-lg md:text-sm font-medium">Organizations</CardTitle>
              <BusinessIcon className="h-8 w-8 sm:h-6 sm:w-6 md:h-4 md:w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-4xl sm:text-3xl md:text-2xl font-bold">24</div>
              <p className="text-lg sm:text-base md:text-xs text-muted-foreground mt-2 sm:mt-1">+3 this month</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2">
              <CardTitle className="text-xl sm:text-lg md:text-sm font-medium">Active Plans</CardTitle>
              <DescriptionIcon className="h-8 w-8 sm:h-6 sm:w-6 md:h-4 md:w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-4xl sm:text-3xl md:text-2xl font-bold">18</div>
              <p className="text-lg sm:text-base md:text-xs text-muted-foreground mt-2 sm:mt-1">5 templates available</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2">
              <CardTitle className="text-xl sm:text-lg md:text-sm font-medium">Monthly Revenue</CardTitle>
              <AttachMoneyIcon className="h-8 w-8 sm:h-6 sm:w-6 md:h-4 md:w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-4xl sm:text-3xl md:text-2xl font-bold">KES 1.2M</div>
              <p className="text-lg sm:text-base md:text-xs text-muted-foreground mt-2 sm:mt-1">+12% from last month</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4 sm:pb-3 md:pb-2">
              <CardTitle className="text-xl sm:text-lg md:text-sm font-medium">Pending Requests</CardTitle>
              <TimelineIcon className="h-8 w-8 sm:h-6 sm:w-6 md:h-4 md:w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-4xl sm:text-3xl md:text-2xl font-bold">7</div>
              <p className="text-lg sm:text-base md:text-xs text-muted-foreground mt-2 sm:mt-1">Require attention</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-7 gap-2 sm:gap-1.5 md:gap-1 h-auto md:h-10 p-2 sm:p-1.5 md:p-1">
            <TabsTrigger value="organizations" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-4 sm:px-3 md:px-2 touch-manipulation">
              <BusinessIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-4 md:w-4 mr-2 sm:mr-1.5 md:mr-2" />
              <span className="hidden lg:inline">Organizations</span>
              <span className="lg:hidden">Orgs</span>
            </TabsTrigger>
            <TabsTrigger value="plans" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-4 sm:px-3 md:px-2 touch-manipulation">
              <DescriptionIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-4 md:w-4 mr-2 sm:mr-1.5 md:mr-2" />
              Plans
            </TabsTrigger>
            <TabsTrigger value="billing" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-4 sm:px-3 md:px-2 touch-manipulation">
              <AttachMoneyIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-4 md:w-4 mr-2 sm:mr-1.5 md:mr-2" />
              <span className="hidden lg:inline">Billing</span>
              <span className="lg:hidden">Bill</span>
            </TabsTrigger>
            <TabsTrigger value="subscriptions" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-4 sm:px-3 md:px-2 touch-manipulation">
              <AttachMoneyIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-4 md:w-4 mr-2 sm:mr-1.5 md:mr-2" />
              <span className="hidden lg:inline">Subscriptions</span>
              <span className="lg:hidden">Subs</span>
            </TabsTrigger>
            <TabsTrigger value="usage" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-4 sm:px-3 md:px-2 touch-manipulation">
              <TimelineIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-4 md:w-4 mr-2 sm:mr-1.5 md:mr-2" />
              Usage
            </TabsTrigger>
            <TabsTrigger value="requests" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-4 sm:px-3 md:px-2 touch-manipulation">
              <PeopleIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-4 md:w-4 mr-2 sm:mr-1.5 md:mr-2" />
              <span className="hidden lg:inline">Requests</span>
              <span className="lg:hidden">Reqs</span>
            </TabsTrigger>
            <TabsTrigger value="test-accounts" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-4 sm:px-3 md:px-2 touch-manipulation">
              <SettingsIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-4 md:w-4 mr-2 sm:mr-1.5 md:mr-2" />
              <span className="hidden lg:inline">Test Accounts</span>
              <span className="lg:hidden">Test</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="organizations" className="space-y-6 sm:space-y-4">
            <OrganizationsTab />
          </TabsContent>

          <TabsContent value="plans" className="space-y-6 sm:space-y-4">
            <PlanTemplatesTab />
          </TabsContent>

          <TabsContent value="billing" className="space-y-6 sm:space-y-4">
            <BillingTab />
          </TabsContent>

          <TabsContent value="subscriptions" className="space-y-6 sm:space-y-4">
            <SubscriptionBillingTab />
          </TabsContent>

          <TabsContent value="usage" className="space-y-6 sm:space-y-4">
            <UsageTab />
            <UsageOverageManager />
          </TabsContent>

          <TabsContent value="requests" className="space-y-6 sm:space-y-4">
            <RequestsTab />
          </TabsContent>

          <TabsContent value="test-accounts" className="space-y-6 sm:space-y-4">
            <TestAccountsTab />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
