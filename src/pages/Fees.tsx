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
          <h1 className="text-4xl sm:text-3xl md:text-4xl font-bold">Fee Management</h1>
          <p className="text-lg sm:text-base text-muted-foreground mt-2 sm:mt-1">
            Manage fee profiles, invoices, and payments
          </p>
        </div>

        {/* Statistics Cards */}
        <div className="grid gap-5 sm:gap-4 grid-cols-2 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-3 sm:pb-2">
              <p className="text-lg sm:text-sm text-muted-foreground">Total Invoiced</p>
            </CardHeader>
            <CardContent>
              <p className="text-3xl sm:text-2xl font-bold">
                KES {(stats?.totalInvoiced || 0).toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3 sm:pb-2">
              <p className="text-lg sm:text-sm text-muted-foreground">Total Collected</p>
            </CardHeader>
            <CardContent>
              <p className="text-3xl sm:text-2xl font-bold text-success">
                KES {(stats?.totalCollected || 0).toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3 sm:pb-2">
              <p className="text-lg sm:text-sm text-muted-foreground">Pending</p>
            </CardHeader>
            <CardContent>
              <p className="text-3xl sm:text-2xl font-bold text-destructive">
                KES {(stats?.totalPending || 0).toLocaleString()}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3 sm:pb-2">
              <p className="text-lg sm:text-sm text-muted-foreground">Invoices</p>
            </CardHeader>
            <CardContent>
              <p className="text-3xl sm:text-2xl font-bold">
                {stats?.totalInvoices || 0}
              </p>
              <p className="text-base sm:text-xs text-muted-foreground">
                {stats?.paidCount || 0} paid, {stats?.pendingCount || 0} pending
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="search" className="space-y-6 sm:space-y-6">
          <TabsList className="w-full sm:w-auto flex-wrap h-auto gap-2 sm:gap-0 p-1.5 sm:p-1">
            <ProtectedFeature permission="view_financial_data">
              <TabsTrigger value="search" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-4 sm:px-3 touch-manipulation flex-1 sm:flex-initial">
                <span className="hidden sm:inline">Search Student</span>
                <span className="sm:hidden">Search</span>
              </TabsTrigger>
            </ProtectedFeature>
            <ProtectedFeature permission="view_financial_data">
              <TabsTrigger value="invoices" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-4 sm:px-3 touch-manipulation flex-1 sm:flex-initial">Invoices</TabsTrigger>
            </ProtectedFeature>
            <ProtectedFeature permission="view_financial_data">
              <TabsTrigger value="payments" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-4 sm:px-3 touch-manipulation flex-1 sm:flex-initial">Payments</TabsTrigger>
            </ProtectedFeature>
            <ProtectedFeature permission="manage_fee_profiles">
              <TabsTrigger value="fee-profiles" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-4 sm:px-3 touch-manipulation flex-1 sm:flex-initial">
                <span className="hidden sm:inline">Fee Profiles</span>
                <span className="sm:hidden">Profiles</span>
              </TabsTrigger>
            </ProtectedFeature>
            <ProtectedFeature permission="view_own_fees">
              <TabsTrigger value="my-fees" className="text-base sm:text-sm min-h-[44px] sm:min-h-[36px] px-4 sm:px-3 touch-manipulation flex-1 sm:flex-initial">
                <span className="hidden sm:inline">My Fees</span>
                <span className="sm:hidden">Fees</span>
              </TabsTrigger>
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