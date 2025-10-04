import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useFeeStats } from "@/hooks/useFees";
import { FeeProfilesTab } from "@/components/fees/FeeProfilesTab";
import { InvoicesTab } from "@/components/fees/InvoicesTab";
import { PaymentsTab } from "@/components/fees/PaymentsTab";
import { StudentFeesView } from "@/components/fees/StudentFeesView";
import { StudentFeeSearch } from "@/components/fees/StudentFeeSearch";
import { ProtectedFeature, usePermission } from "@/lib/rbac";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";

const Fees = () => {
  const { data: stats } = useFeeStats();
  const canManageFees = usePermission("manage_fee_profiles");
  const canViewFees = usePermission("view_financial_data");
  const canViewOwnFees = usePermission("view_own_fees");

  if (!canManageFees && !canViewFees && !canViewOwnFees) {
    return (
      <DashboardLayout>
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            You don't have permission to access fee management.
          </AlertDescription>
        </Alert>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold">Fee Management</h1>
          <p className="text-muted-foreground">
            Manage fee profiles, invoices, and payments
          </p>
        </div>

        {/* Statistics Cards */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <p className="text-sm text-muted-foreground">Total Invoiced</p>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                KES {(stats?.totalInvoiced || 0).toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <p className="text-sm text-muted-foreground">Total Collected</p>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-success">
                KES {(stats?.totalCollected || 0).toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <p className="text-sm text-muted-foreground">Pending</p>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-destructive">
                KES {(stats?.totalPending || 0).toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <p className="text-sm text-muted-foreground">Invoices</p>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">
                {stats?.totalInvoices || 0}
              </p>
              <p className="text-xs text-muted-foreground">
                {stats?.paidCount || 0} paid, {stats?.pendingCount || 0} pending
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="search" className="space-y-6">
          <TabsList>
            <ProtectedFeature permission="view_financial_data">
              <TabsTrigger value="search">Search Student</TabsTrigger>
            </ProtectedFeature>
            <ProtectedFeature permission="view_financial_data">
              <TabsTrigger value="invoices">Invoices</TabsTrigger>
            </ProtectedFeature>
            <ProtectedFeature permission="view_financial_data">
              <TabsTrigger value="payments">Payments</TabsTrigger>
            </ProtectedFeature>
            <ProtectedFeature permission="manage_fee_profiles">
              <TabsTrigger value="fee-profiles">Fee Profiles</TabsTrigger>
            </ProtectedFeature>
            <ProtectedFeature permission="view_own_fees">
              <TabsTrigger value="my-fees">My Fees</TabsTrigger>
            </ProtectedFeature>
          </TabsList>

          <ProtectedFeature permission="view_financial_data">
            <TabsContent value="search">
              <StudentFeeSearch />
            </TabsContent>
          </ProtectedFeature>

          <ProtectedFeature permission="view_financial_data">
            <TabsContent value="invoices">
              <InvoicesTab />
            </TabsContent>
          </ProtectedFeature>

          <ProtectedFeature permission="view_financial_data">
            <TabsContent value="payments">
              <PaymentsTab />
            </TabsContent>
          </ProtectedFeature>

          <ProtectedFeature permission="manage_fee_profiles">
            <TabsContent value="fee-profiles">
              <FeeProfilesTab />
            </TabsContent>
          </ProtectedFeature>

          <ProtectedFeature permission="view_own_fees">
            <TabsContent value="my-fees">
              <StudentFeesView />
            </TabsContent>
          </ProtectedFeature>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default Fees;