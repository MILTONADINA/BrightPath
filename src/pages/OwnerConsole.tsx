import { useState } from "react";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Building2, FileText, DollarSign, Activity, Settings, Users } from "lucide-react";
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
      <div className="space-y-6">
        <div>
          <h1 className="text-5xl sm:text-4xl md:text-4xl font-bold tracking-tight">Organization Owner Console</h1>
          <p className="text-muted-foreground text-xl sm:text-lg mt-3 sm:mt-2">
            Manage your school network, organizations, billing, and subscriptions
          </p>
        </div>

        {/* Owner Access Notice */}
        <Card className="border-l-4 border-l-primary bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Organization Owner Access
            </CardTitle>
            <CardDescription className="text-base">
              You have full access to organization-level features. This includes managing organizations,
              schools in your network, billing, plans, and subscriptions. You do not have direct access
              to school-specific operations like students, grades, attendance, or teacher tools.
            </CardDescription>
          </CardHeader>
        </Card>

        {/* Quick Stats */}
        <div className="grid gap-5 sm:gap-4 grid-cols-2 md:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 sm:pb-2">
              <CardTitle className="text-lg sm:text-sm font-medium">Organizations</CardTitle>
              <Building2 className="h-6 w-6 sm:h-4 sm:w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl sm:text-2xl font-bold">24</div>
              <p className="text-base sm:text-xs text-muted-foreground">+3 this month</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 sm:pb-2">
              <CardTitle className="text-lg sm:text-sm font-medium">Active Plans</CardTitle>
              <FileText className="h-6 w-6 sm:h-4 sm:w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl sm:text-2xl font-bold">18</div>
              <p className="text-base sm:text-xs text-muted-foreground">5 templates available</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 sm:pb-2">
              <CardTitle className="text-lg sm:text-sm font-medium">Monthly Revenue</CardTitle>
              <DollarSign className="h-6 w-6 sm:h-4 sm:w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl sm:text-2xl font-bold">KES 1.2M</div>
              <p className="text-base sm:text-xs text-muted-foreground">+12% from last month</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3 sm:pb-2">
              <CardTitle className="text-lg sm:text-sm font-medium">Pending Requests</CardTitle>
              <Activity className="h-6 w-6 sm:h-4 sm:w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl sm:text-2xl font-bold">7</div>
              <p className="text-base sm:text-xs text-muted-foreground">Require attention</p>
            </CardContent>
          </Card>
        </div>

        {/* Main Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-7 gap-1.5 sm:gap-1 h-auto sm:h-10 p-1.5 sm:p-1">
            <TabsTrigger value="organizations" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-3 sm:px-2">
              <Building2 className="h-5 w-5 sm:h-4 sm:w-4 mr-1.5 sm:mr-2" />
              <span className="hidden lg:inline">Organizations</span>
              <span className="lg:hidden">Orgs</span>
            </TabsTrigger>
            <TabsTrigger value="plans" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-3 sm:px-2">
              <FileText className="h-5 w-5 sm:h-4 sm:w-4 mr-1.5 sm:mr-2" />
              Plans
            </TabsTrigger>
            <TabsTrigger value="billing" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-3 sm:px-2">
              <DollarSign className="h-5 w-5 sm:h-4 sm:w-4 mr-1.5 sm:mr-2" />
              <span className="hidden lg:inline">Billing</span>
              <span className="lg:hidden">Bill</span>
            </TabsTrigger>
            <TabsTrigger value="subscriptions" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-3 sm:px-2">
              <DollarSign className="h-5 w-5 sm:h-4 sm:w-4 mr-1.5 sm:mr-2" />
              <span className="hidden lg:inline">Subscriptions</span>
              <span className="lg:hidden">Subs</span>
            </TabsTrigger>
            <TabsTrigger value="usage" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-3 sm:px-2">
              <Activity className="h-5 w-5 sm:h-4 sm:w-4 mr-1.5 sm:mr-2" />
              Usage
            </TabsTrigger>
            <TabsTrigger value="requests" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-3 sm:px-2">
              <Users className="h-5 w-5 sm:h-4 sm:w-4 mr-1.5 sm:mr-2" />
              <span className="hidden lg:inline">Requests</span>
              <span className="lg:hidden">Reqs</span>
            </TabsTrigger>
            <TabsTrigger value="test-accounts" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-3 sm:px-2">
              <Settings className="h-5 w-5 sm:h-4 sm:w-4 mr-1.5 sm:mr-2" />
              <span className="hidden lg:inline">Test Accounts</span>
              <span className="lg:hidden">Test</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="organizations" className="space-y-4">
            <OrganizationsTab />
          </TabsContent>

          <TabsContent value="plans" className="space-y-4">
            <PlanTemplatesTab />
          </TabsContent>

          <TabsContent value="billing" className="space-y-4">
            <BillingTab />
          </TabsContent>

          <TabsContent value="subscriptions" className="space-y-4">
            <SubscriptionBillingTab />
          </TabsContent>

          <TabsContent value="usage" className="space-y-4">
            <UsageTab />
            <UsageOverageManager />
          </TabsContent>

          <TabsContent value="requests" className="space-y-4">
            <RequestsTab />
          </TabsContent>

          <TabsContent value="test-accounts" className="space-y-4">
            <TestAccountsTab />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
