import { DashboardLayout } from "@/components/DashboardLayout";
import { SubscriptionBillingView } from "@/components/parents/SubscriptionBillingView";
import Box from "@mui/material/Box";

export default function ParentSubscriptionBilling() {
  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 4, sm: 3 } }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: { xs: 1.5, sm: 1 } }}>
          <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700 }}>Subscription Billing</Box>
          <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary' }}>
            View and manage your school's subscription invoices
          </Box>
        </Box>
        <SubscriptionBillingView />
      </Box>
    </DashboardLayout>
  );
}
