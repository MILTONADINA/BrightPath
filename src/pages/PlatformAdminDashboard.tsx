import { DashboardLayout } from "@/components/DashboardLayout";
import { VendorDashboard as VendorDashboardComponent } from "@/components/vendors/VendorDashboard";
import { VendorTransferRequests } from "@/components/vendors/VendorTransferRequests";
import { PrincipalTransferRequests } from "@/components/platform/PrincipalTransferRequests";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";

const PlatformAdminDashboard = () => {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Platform Admin Dashboard</h1>
          <p className="text-muted-foreground">
            Manage tenants, subscriptions, and approve principal transfer requests
          </p>
        </div>

        <Tabs defaultValue="transfers" className="space-y-6">
          <TabsList>
            <TabsTrigger value="transfers">Transfer Requests</TabsTrigger>
            <TabsTrigger value="vendors">Vendor Requests</TabsTrigger>
            <TabsTrigger value="tenants">Tenant Management</TabsTrigger>
            <TabsTrigger value="subscriptions">Subscriptions & Plans</TabsTrigger>
          </TabsList>

          <TabsContent value="transfers">
            <PrincipalTransferRequests />
          </TabsContent>

          <TabsContent value="vendors">
            <VendorTransferRequests />
          </TabsContent>

          <TabsContent value="tenants">
            <VendorDashboardComponent />
          </TabsContent>

          <TabsContent value="subscriptions">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-bold">Subscription Plans</h2>
                  <p className="text-muted-foreground">
                    Manage subscription plans, pricing, and add-ons
                  </p>
                </div>
                <Button onClick={() => window.location.href = '/vendor/subscriptions'}>
                  Open Full Subscription Manager
                </Button>
              </div>
              <p className="text-sm text-muted-foreground">
                Navigate to the full subscription management interface to:
              </p>
              <ul className="list-disc list-inside space-y-2 text-sm text-muted-foreground">
                <li>Create and manage subscription plans</li>
                <li>Configure pricing tiers</li>
                <li>Manage add-ons and features</li>
                <li>View revenue and analytics</li>
                <li>Set up country-specific pricing</li>
              </ul>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default PlatformAdminDashboard;
