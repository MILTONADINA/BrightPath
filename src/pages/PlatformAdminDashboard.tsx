import { DashboardLayout } from "@/components/DashboardLayout";
import { VendorDashboard as VendorDashboardComponent } from "@/components/vendors/VendorDashboard";
import { VendorTransferRequests } from "@/components/vendors/VendorTransferRequests";
import { PrincipalTransferRequests } from "@/components/platform/PrincipalTransferRequests";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SubscriptionManager } from "@/components/platform/SubscriptionManager";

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
            <SubscriptionManager />
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default PlatformAdminDashboard;
