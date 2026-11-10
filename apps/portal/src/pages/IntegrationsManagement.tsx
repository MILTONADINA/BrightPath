import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import BoltIcon from "@mui/icons-material/Bolt";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import TimelineIcon from "@mui/icons-material/Timeline";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import WebhookIcon from "@mui/icons-material/Webhook";
import { APIKeysTab } from "@/components/integrations/APIKeysTab";
import { WebhooksTab } from "@/components/integrations/WebhooksTab";
import { WEBHOOKS_ADMITTED } from "@/lib/webhook-admission";
import { PaymentGatewaysTab } from "@/components/integrations/PaymentGatewaysTab";
import { AutomationWorkflowsTab } from "@/components/integrations/AutomationWorkflowsTab";
import { IntegrationLogsTab } from "@/components/integrations/IntegrationLogsTab";
import { DashboardLayout } from "@/components/DashboardLayout";
import { FeatureGate } from "@/components/ui/FeatureGate";
import Box from "@mui/material/Box";

export default function IntegrationsManagement() {
  return (
    <DashboardLayout>
      {/* duplicate-key fix (TS1117): last-wins px:3/py:5 was what actually rendered — keep it, drop the dead sm variants */}
      <Box sx={{ maxWidth: '80rem', mx: 'auto', px: 3, py: 5 }}>
        <Box sx={{ mb: { xs: 4, sm: 3 } }}>
          <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700, display: 'flex', alignItems: 'center', gap: { sm: 1 } }}>
            <BoltIcon sx={{ height: { sm: 32 }, width: { sm: 32 } }} />
            Integrations &amp; Automation
          </Box>
          <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 1 } }}>
            Manage API keys, payment gateways, and automation workflows
          </Box>
        </Box>

        <Tabs defaultValue="api-keys" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 3 } }}>
          <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: { sm: `repeat(${WEBHOOKS_ADMITTED ? 5 : 4}, 1fr)` }, gap: { sm: 0 }, height: { sm: 40 } }}>
            <TabsTrigger value="api-keys" sx={{ minHeight: { sm: '36px' }, fontSize: { sm: '0.875rem' }, flexDirection: { sm: 'row' }, gap: { sm: 0 } }}>
              <VpnKeyIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: { sm: 1 } }} />
              <span>API Keys</span>
            </TabsTrigger>
            {/* Feature 76 FR-001: webhooks are not admitted, so they are not advertised. */}
            {WEBHOOKS_ADMITTED && (
              <TabsTrigger value="webhooks" sx={{ minHeight: { sm: '36px' }, fontSize: { sm: '0.875rem' }, flexDirection: { sm: 'row' }, gap: { sm: 0 } }}>
                <WebhookIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: { sm: 1 } }} />
                <span>Webhooks</span>
              </TabsTrigger>
            )}
            <TabsTrigger value="payments" sx={{ minHeight: { sm: '36px' }, fontSize: { sm: '0.875rem' }, flexDirection: { sm: 'row' }, gap: { sm: 0 } }}>
              <CreditCardIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: { sm: 1 } }} />
              <span>Payments</span>
            </TabsTrigger>
            <TabsTrigger value="workflows" sx={{ minHeight: { sm: '36px' }, fontSize: { sm: '0.875rem' }, flexDirection: { sm: 'row' }, gap: { sm: 0 } }}>
              <BoltIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: { sm: 1 } }} />
              <span>Workflows</span>
            </TabsTrigger>
            <TabsTrigger value="logs" sx={{ minHeight: { sm: '36px' }, fontSize: { sm: '0.875rem' }, flexDirection: { sm: 'row' }, gap: { sm: 0 }, gridColumn: { sm: 'span 1' } }}>
              <TimelineIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: { sm: 1 } }} />
              <span>Logs</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="api-keys">
            <FeatureGate featureKey="api_access">
              <APIKeysTab />
            </FeatureGate>
          </TabsContent>

          {WEBHOOKS_ADMITTED && (
            <TabsContent value="webhooks">
              <FeatureGate featureKey="api_access">
                <WebhooksTab />
              </FeatureGate>
            </TabsContent>
          )}

          <TabsContent value="payments">
            <PaymentGatewaysTab />
          </TabsContent>

          <TabsContent value="workflows">
            <AutomationWorkflowsTab />
          </TabsContent>

          <TabsContent value="logs">
            <IntegrationLogsTab />
          </TabsContent>
        </Tabs>
      </Box>
    </DashboardLayout>
  );
}
