import { DashboardLayout } from "@/components/DashboardLayout";
import { PageHeader } from "@/components/layout/PageHeader";
import { BillingTab } from "@/components/owner/BillingTab";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function OwnerBilling() {
  const navigate = useNavigate();

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-start gap-4">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/owner/console")}
            className="mt-1"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1">
            <PageHeader
              title="Billing & Plans"
              subtitle="Manage subscriptions, invoices, payments, and billing settings"
              showBreadcrumbs={false}
            />
          </div>
        </div>

        <BillingTab />
      </div>
    </DashboardLayout>
  );
}
