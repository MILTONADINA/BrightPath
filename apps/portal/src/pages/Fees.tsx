import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useFeeStats } from "@/hooks/useFees";
import { FeeProfilesTab } from "@/components/fees/FeeProfilesTab";
import { InvoicesTab } from "@/components/fees/InvoicesTab";
import { PaymentsTab } from "@/components/fees/PaymentsTab";
import { StudentFeesView } from "@/components/fees/StudentFeesView";
import { StudentFeeSearch } from "@/components/fees/StudentFeeSearch";
import { FeatureGate } from "@/components/ui/FeatureGate";
import { ErrorState } from "@/components/shared/ErrorState";
import Box from "@mui/material/Box";
import { formatFeeAggregate, resolveNamedFeeCurrency } from "@/lib/fee-currency";

const Fees = () => {
  const { data: stats, error: statsError, refetch: refetchStats } = useFeeStats();
  // INV-MONEY-001: /finance/stats names the aggregate unit; never stamp its values with KES.
  const feeCurrency = resolveNamedFeeCurrency(stats?.currency);

  // INV-TRUTH-001: a failed ledger read is not three zero-valued totals and a
  // zero invoice count. Stop before any financial facts or success tabs render.
  if (statsError) {
    return (
      <ErrorState
        error={statsError}
        title="Failed to load fee statistics"
        message="Fee totals are unavailable. Please try again."
        retry={() => void refetchStats()}
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <div>
          <Box component="h1" sx={{ fontSize: { md: '2.25rem' }, fontWeight: 700 }}>Fee Management</Box>
          <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 0.5 } }}>
            Manage fee profiles, invoices, and payments
          </Box>
        </div>

        {/* Statistics Cards */}
        <Box sx={{ display: 'grid', gap: { xs: 3, md: 2 }, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, 1fr)' } }}>
          <Card>
            <CardHeader sx={{ pb: { md: 1 }, p: { md: 3 } }}>
              <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Total Invoiced</Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700 }}>
                {formatFeeAggregate(stats?.totalInvoiced ?? 0, feeCurrency)}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: { md: 1 }, p: { md: 3 } }}>
              <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Total Collected</Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700, color: 'success.main' }}>
                {formatFeeAggregate(stats?.totalCollected ?? 0, feeCurrency)}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: { md: 1 }, p: { md: 3 } }}>
              <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Pending</Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700, color: 'error.main' }}>
                {formatFeeAggregate(stats?.totalOutstanding ?? 0, feeCurrency)}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: { md: 1 }, p: { md: 3 } }}>
              <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Invoices</Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700 }}>
                {stats?.invoiceCount ?? 0}
              </Box>
              <Box component="p" sx={{ fontSize: { md: '0.75rem' }, color: 'text.secondary', mt: { sm: 0.5 } }}>
                {stats?.paidInvoices ?? 0} paid, {stats?.pendingInvoices ?? 0} pending
              </Box>
            </CardContent>
          </Card>
        </Box>

        {/* Tabs */}
        <Tabs defaultValue="search" sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 } }}>
          <TabsList sx={{ width: { sm: 'auto' }, flexWrap: 'wrap', height: 'auto', gap: { sm: 0.5 }, p: { md: 0.5 } }}>
            <FeatureGate permission="view_financial_data">
              <TabsTrigger value="search" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>
                <Box component="span" sx={{ display: { sm: 'inline' } }}>Search Student</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>Search</Box>
              </TabsTrigger>
            </FeatureGate>
            <FeatureGate permission="view_financial_data">
              <TabsTrigger value="invoices" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>Invoices</TabsTrigger>
            </FeatureGate>
            <FeatureGate permission="view_financial_data">
              <TabsTrigger value="payments" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>Payments</TabsTrigger>
            </FeatureGate>
            <FeatureGate permission="manage_fee_profiles">
              <TabsTrigger value="fee-profiles" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>
                <Box component="span" sx={{ display: { sm: 'inline' } }}>Fee Profiles</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>Profiles</Box>
              </TabsTrigger>
            </FeatureGate>
            <FeatureGate permission="view_own_fees">
              <TabsTrigger value="my-fees" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>
                <Box component="span" sx={{ display: { sm: 'inline' } }}>My Fees</Box>
                <Box component="span" sx={{ display: { sm: 'none' } }}>Fees</Box>
              </TabsTrigger>
            </FeatureGate>
          </TabsList>

          <FeatureGate permission="view_financial_data">
            <TabsContent value="search">
              <StudentFeeSearch />
            </TabsContent>
          </FeatureGate>

          <FeatureGate permission="view_financial_data">
            <TabsContent value="invoices">
              <InvoicesTab />
            </TabsContent>
          </FeatureGate>

          <FeatureGate permission="view_financial_data">
            <TabsContent value="payments">
              <PaymentsTab />
            </TabsContent>
          </FeatureGate>

          <FeatureGate permission="manage_fee_profiles">
            <TabsContent value="fee-profiles">
              <FeeProfilesTab />
            </TabsContent>
          </FeatureGate>

          <FeatureGate permission="view_own_fees">
            <TabsContent value="my-fees">
              <StudentFeesView />
            </TabsContent>
          </FeatureGate>
        </Tabs>
    </Box>
  );
};

export default Fees;
