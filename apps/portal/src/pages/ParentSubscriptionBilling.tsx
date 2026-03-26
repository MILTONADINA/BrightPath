import { DashboardLayout } from "@/components/DashboardLayout";
import { SubscriptionBillingView } from "@/components/parents/SubscriptionBillingView";
import Box from "@mui/material/Box";

export default function ParentSubscriptionBilling() {
  return (
    <DashboardLayout>
      <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 3 } ,  display: 'flex', flexDirection: 'column', gap: 4 }}>
        <Box sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 1 } ,  display: 'flex', flexDirection: 'column', gap: 1.5 }}>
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
