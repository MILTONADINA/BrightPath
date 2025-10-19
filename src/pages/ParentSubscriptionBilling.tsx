import { DashboardLayout } from "@/components/DashboardLayout";
import { SubscriptionBillingView } from "@/components/parents/SubscriptionBillingView";

export default function ParentSubscriptionBilling() {
  return (
    <DashboardLayout>
      <div className="space-y-8 sm:space-y-6">
        <div className="space-y-3 sm:space-y-2">
          <h1 className="text-5xl sm:text-3xl font-bold tracking-tight">Subscription Billing</h1>
          <p className="text-xl sm:text-base text-muted-foreground">
            View and manage your school's subscription invoices
          </p>
        </div>
        <SubscriptionBillingView />
      </div>
    </DashboardLayout>
  );
}
