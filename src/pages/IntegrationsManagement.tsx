import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import BoltIcon from "@mui/icons-material/Bolt";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import TimelineIcon from "@mui/icons-material/Timeline";
import VpnKeyIcon from "@mui/icons-material/VpnKey";
import { APIKeysTab } from "@/components/integrations/APIKeysTab";
import { WebhooksTab } from "@/components/integrations/WebhooksTab";
import { PaymentGatewaysTab } from "@/components/integrations/PaymentGatewaysTab";
import { AutomationWorkflowsTab } from "@/components/integrations/AutomationWorkflowsTab";
import { IntegrationLogsTab } from "@/components/integrations/IntegrationLogsTab";
import { DashboardLayout } from "@/components/DashboardLayout";
import { FeatureGate } from "@/components/ui/FeatureGate";

export default function IntegrationsManagement() {
  return (
    <DashboardLayout>
      <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-7xl">
        <div className="mb-8 sm:mb-6">
          <h1 className="text-5xl sm:text-3xl font-bold flex items-center gap-4 sm:gap-2">
            <BoltIcon className="h-12 w-12 sm:h-8 sm:w-8" />
            Integrations & Automation
          </h1>
          <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">
            Manage API keys, webhooks, payment gateways, and automation workflows
          </p>
        </div>

        <Tabs defaultValue="api-keys" className="space-y-8 sm:space-y-6">
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-5 gap-2 sm:gap-0 h-auto sm:h-10">
            <TabsTrigger value="api-keys" className="touch-manipulation min-h-[56px] sm:min-h-[36px] text-base sm:text-sm flex-col sm:flex-row gap-2 sm:gap-0">
              <VpnKeyIcon className="h-6 w-6 sm:h-4 sm:w-4 sm:mr-2" />
              <span>API Keys</span>
            </TabsTrigger>
            <TabsTrigger value="webhooks" className="touch-manipulation min-h-[56px] sm:min-h-[36px] text-base sm:text-sm flex-col sm:flex-row gap-2 sm:gap-0">
              <Webhook className="h-6 w-6 sm:h-4 sm:w-4 sm:mr-2" />
              <span>Webhooks</span>
            </TabsTrigger>
            <TabsTrigger value="payments" className="touch-manipulation min-h-[56px] sm:min-h-[36px] text-base sm:text-sm flex-col sm:flex-row gap-2 sm:gap-0">
              <CreditCardIcon className="h-6 w-6 sm:h-4 sm:w-4 sm:mr-2" />
              <span>Payments</span>
            </TabsTrigger>
            <TabsTrigger value="workflows" className="touch-manipulation min-h-[56px] sm:min-h-[36px] text-base sm:text-sm flex-col sm:flex-row gap-2 sm:gap-0">
              <BoltIcon className="h-6 w-6 sm:h-4 sm:w-4 sm:mr-2" />
              <span>Workflows</span>
            </TabsTrigger>
            <TabsTrigger value="logs" className="touch-manipulation min-h-[56px] sm:min-h-[36px] text-base sm:text-sm flex-col sm:flex-row gap-2 sm:gap-0 col-span-2 sm:col-span-1">
              <TimelineIcon className="h-6 w-6 sm:h-4 sm:w-4 sm:mr-2" />
              <span>Logs</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="api-keys">
            <FeatureGate featureKey="api_access">
              <APIKeysTab />
            </FeatureGate>
          </TabsContent>

          <TabsContent value="webhooks">
            <FeatureGate featureKey="api_access">
              <WebhooksTab />
            </FeatureGate>
          </TabsContent>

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
      </div>
    </DashboardLayout>
  );
}
