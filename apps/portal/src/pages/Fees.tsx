import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { useFeeStats } from "@/hooks/useFees";
import { FeeProfilesTab } from "@/components/fees/FeeProfilesTab";
import { InvoicesTab } from "@/components/fees/InvoicesTab";
import { PaymentsTab } from "@/components/fees/PaymentsTab";
import { StudentFeesView } from "@/components/fees/StudentFeesView";
import { StudentFeeSearch } from "@/components/fees/StudentFeeSearch";
import { FeatureGate } from "@/components/ui/FeatureGate";
import Box from "@mui/material/Box";

const Fees = () => {
  const { data: stats } = useFeeStats();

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
        <Box sx={{ gap: { md: 2 }, gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 3, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
          <Card>
            <CardHeader sx={{ pb: { md: 1 }, p: { md: 3 } }}>
              <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Total Invoiced</Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700 }}>
                KES {(stats?.totalInvoiced || 0).toLocaleString()}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: { md: 1 }, p: { md: 3 } }}>
              <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Total Collected</Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700, color: 'success.main' }}>
                KES {(stats?.totalCollected || 0).toLocaleString()}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: { md: 1 }, p: { md: 3 } }}>
              <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Pending</Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700, color: 'error.main' }}>
                KES {(stats?.totalPending || 0).toLocaleString()}
              </Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: { md: 1 }, p: { md: 3 } }}>
              <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Invoices</Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 }, pt: { md: 0 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700 }}>
                {stats?.totalInvoices || 0}
              </Box>
              <Box component="p" sx={{ fontSize: { md: '0.75rem' }, color: 'text.secondary', mt: { sm: 0.5 } }}>
                {stats?.paidCount || 0} paid, {stats?.pendingCount || 0} pending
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
