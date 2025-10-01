import { DashboardLayout } from "@/components/DashboardLayout";
import { VendorTransferRequests } from "@/components/vendor/VendorTransferRequests";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Building2, Users, Clock, CheckCircle2 } from "lucide-react";
import { useTenants } from "@/hooks/useTenants";
import { usePendingTransferRequests } from "@/hooks/usePrincipalTransfer";

const VendorDashboard = () => {
  const { tenants, isLoading: tenantsLoading } = useTenants();
  const { data: pendingRequests } = usePendingTransferRequests();

  const stats = {
    totalTenants: tenants?.length || 0,
    activeTenants: tenants?.filter((t) => t.active).length || 0,
    pendingRequests: pendingRequests?.length || 0,
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold">Vendor Dashboard</h1>
          <p className="text-muted-foreground">
            Manage all tenants and approve principal transfer requests
          </p>
        </div>

        {/* Stats Overview */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                <p className="text-sm text-muted-foreground">Total Tenants</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{stats.totalTenants}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-success" />
                <p className="text-sm text-muted-foreground">Active Tenants</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{stats.activeTenants}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-warning" />
                <p className="text-sm text-muted-foreground">Pending Requests</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{stats.pendingRequests}</p>
            </CardContent>
          </Card>
        </div>

        {/* Transfer Requests */}
        <VendorTransferRequests />

        {/* Tenants Overview */}
        <Card>
          <CardHeader>
            <CardTitle>All Tenants</CardTitle>
          </CardHeader>
          <CardContent>
            {tenantsLoading ? (
              <div className="text-center py-8 text-muted-foreground">Loading tenants...</div>
            ) : tenants && tenants.length > 0 ? (
              <div className="space-y-2">
                {tenants.map((tenant) => (
                  <div
                    key={tenant.id}
                    className="flex items-center justify-between p-3 rounded-lg border"
                  >
                    <div className="flex items-center gap-3">
                      <Building2 className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="font-medium">{tenant.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {tenant.country_code} • {tenant.currency} • {tenant.tier}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {tenant.active ? (
                        <span className="text-xs px-2 py-1 rounded-full bg-success/10 text-success">
                          Active
                        </span>
                      ) : (
                        <span className="text-xs px-2 py-1 rounded-full bg-destructive/10 text-destructive">
                          Inactive
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">No tenants found</div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
};

export default VendorDashboard;
