import { DashboardLayout } from "@/components/DashboardLayout";
import { VendorDashboard as VendorDashboardComponent } from "@/components/vendors/VendorDashboard";
import { VendorTransferRequests } from "@/components/vendors/VendorTransferRequests";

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

        <VendorTransferRequests />
        <VendorDashboardComponent />
      </div>
    </DashboardLayout>
  );
};

export default PlatformAdminDashboard;
