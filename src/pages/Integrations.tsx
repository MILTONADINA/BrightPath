import { DashboardLayout } from "@/components/DashboardLayout";
import { MpesaIntegrationCard } from "@/components/integrations/MpesaIntegrationCard";
import { SMSIntegrationCard } from "@/components/integrations/SMSIntegrationCard";
import { WhatsAppIntegrationCard } from "@/components/integrations/WhatsAppIntegrationCard";
import { Settings } from "lucide-react";

const Integrations = () => {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Settings className="h-8 w-8" />
            Integrations
          </h1>
          <p className="text-muted-foreground">
            Connect external services to enhance your school management system
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <MpesaIntegrationCard />
          <SMSIntegrationCard />
          <WhatsAppIntegrationCard />
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Integrations;
