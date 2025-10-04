import { DashboardLayout } from "@/components/DashboardLayout";
import { VendorDashboard as VendorDashboardComponent } from "@/components/vendors/VendorDashboard";
import { VendorTransferRequests } from "@/components/vendors/VendorTransferRequests";

const VendorDashboard = () => {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Vendor Dashboard</h1>
          <p className="text-muted-foreground">
            Manage tenants and approve principal transfer requests
          </p>
        </div>

        <VendorTransferRequests />
        <VendorDashboardComponent />
      </div>
    </DashboardLayout>
  );
};

export default VendorDashboard;
