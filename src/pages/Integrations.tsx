import { DashboardLayout } from "@/components/DashboardLayout";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import SettingsIcon from "@mui/icons-material/Settings";
import { MpesaIntegrationCard } from "@/components/integrations/MpesaIntegrationCard";
import { SMSIntegrationCard } from "@/components/integrations/SMSIntegrationCard";
import { WhatsAppIntegrationCard } from "@/components/integrations/WhatsAppIntegrationCard";
import { PaymentGatewayCard } from "@/components/integrations/PaymentGatewayCard";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

const Integrations = () => {
  const { profile } = useAuth();

  // Fetch country-specific payment gateways
  const { data: countryData } = useQuery({
    queryKey: ["country-preset", profile?.tenant_id],
    queryFn: async () => {
      const { data: tenant } = await supabase
        .from("tenants")
        .select("country_code")
        .eq("id", profile?.tenant_id)
        .single();

      if (!tenant) return null;

      const { data: preset } = await supabase
        .from("country_presets")
        .select("id, name, payment_gateways")
        .eq("id", tenant.country_code)
        .single();

      return preset as {
        id: string;
        name: string;
        payment_gateways?: Array<{
          provider: string;
          name: string;
          is_active: boolean;
          config?: unknown;
        }>;
      } | null;
    },
    enabled: !!profile?.tenant_id,
  });

  const paymentGateways = (countryData?.payment_gateways as Array<{
    provider: string;
    name: string;
    is_active: boolean;
    config?: unknown;
  }>) || [];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <SettingsIcon className="h-8 w-8" />
            Integrations
          </h1>
          <p className="text-muted-foreground">
            Connect external services to enhance your school management system
          </p>
        </div>

        {/* Payment Gateways Section */}
        {paymentGateways.length > 0 && (
          <div className="space-y-4">
            <div>
              <h2 className="text-2xl font-semibold flex items-center gap-2">
                <CreditCardIcon className="h-6 w-6" />
                Payment Gateways
              </h2>
              <p className="text-sm text-muted-foreground">
                Available payment methods for {countryData?.name}
              </p>
            </div>
            <div className="grid gap-6 md:grid-cols-2">
              {paymentGateways.map((gateway: unknown) => (
                <PaymentGatewayCard
                  key={gateway.key}
                  gateway={gateway}
                  countryCode={countryData?.id || ""}
                />
              ))}
            </div>
          </div>
        )}

        {/* Legacy M-Pesa Card (for backward compatibility) */}
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">Communication Channels</h2>
          <div className="grid gap-6 md:grid-cols-2">
            <SMSIntegrationCard />
            <WhatsAppIntegrationCard />
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Integrations;
