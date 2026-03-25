import { DashboardLayout } from "@/components/DashboardLayout";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import SettingsIcon from "@mui/icons-material/Settings";
import { MpesaIntegrationCard } from "@/components/integrations/MpesaIntegrationCard";
import { SMSIntegrationCard } from "@/components/integrations/SMSIntegrationCard";
import { WhatsAppIntegrationCard } from "@/components/integrations/WhatsAppIntegrationCard";
import { PaymentGatewayCard } from "@/components/integrations/PaymentGatewayCard";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { fetchTenantCountryPreset } from "@/lib/api/settings";
import Box from "@mui/material/Box";

const Integrations = () => {
  const { profile } = useAuth();

  // Fetch country-specific payment gateways
  const { data: countryData } = useQuery({
    queryKey: ["country-preset", profile?.tenant_id],
    queryFn: async () => {
      return await fetchTenantCountryPreset();
    },
    enabled: !!profile?.tenant_id,
  });

  interface PaymentGateway {
    provider: string;
    name: string;
    is_active: boolean;
    config?: unknown;
  }

  const paymentGateways: PaymentGateway[] = (countryData?.payment_gateways as PaymentGateway[]) || [];

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
            <SettingsIcon sx={{ height: 32, width: 32 }} />
            Integrations
          </Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Connect external services to enhance your school management system
          </Box>
        </div>

        {/* Payment Gateways Section */}
        {paymentGateways.length > 0 && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div>
              <Box component="h2" sx={{ fontSize: '1.5rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
                <CreditCardIcon sx={{ height: 24, width: 24 }} />
                Payment Gateways
              </Box>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Available payment methods for {countryData?.name}
              </Box>
            </div>
            <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
              {paymentGateways.map((gateway) => (
                <PaymentGatewayCard
                  key={gateway.provider}
                  gateway={gateway}
                  countryCode={countryData?.id || ""}
                />
              ))}
            </Box>
          </Box>
        )}

        {/* Legacy M-Pesa Card (for backward compatibility) */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box component="h2" sx={{ fontSize: '1.5rem', fontWeight: 600 }}>Communication Channels</Box>
          <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
            <SMSIntegrationCard />
            <WhatsAppIntegrationCard />
          </Box>
        </Box>
      </Box>
    </DashboardLayout>
  );
};

export default Integrations;
