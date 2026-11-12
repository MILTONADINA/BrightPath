import { DashboardLayout } from "@/components/DashboardLayout";
import SettingsIcon from "@mui/icons-material/Settings";

import { SMSIntegrationCard } from "@/components/integrations/SMSIntegrationCard";
import { WhatsAppIntegrationCard } from "@/components/integrations/WhatsAppIntegrationCard";
import Box from "@mui/material/Box";

const Integrations = () => {
  // No backend route lists country payment gateways (GET /organization/country-preset
  // returns only country_preset_id), so this page shows no gateway section.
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
