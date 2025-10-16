import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Key, Webhook, CreditCard, Zap, Activity } from "lucide-react";
import { APIKeysTab } from "@/components/integrations/APIKeysTab";
import { WebhooksTab } from "@/components/integrations/WebhooksTab";
import { PaymentGatewaysTab } from "@/components/integrations/PaymentGatewaysTab";
import { AutomationWorkflowsTab } from "@/components/integrations/AutomationWorkflowsTab";
import { IntegrationLogsTab } from "@/components/integrations/IntegrationLogsTab";
import { DashboardLayout } from "@/components/DashboardLayout";

export default function IntegrationsManagement() {
  return (
    <DashboardLayout>
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="mb-6">
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <Zap className="h-8 w-8" />
            Integrations & Automation
          </h1>
          <p className="text-muted-foreground mt-2">
            Manage API keys, webhooks, payment gateways, and automation workflows
          </p>
        </div>

        <Tabs defaultValue="api-keys" className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="api-keys">
              <Key className="h-4 w-4 mr-2" />
              API Keys
            </TabsTrigger>
            <TabsTrigger value="webhooks">
              <Webhook className="h-4 w-4 mr-2" />
              Webhooks
            </TabsTrigger>
            <TabsTrigger value="payments">
              <CreditCard className="h-4 w-4 mr-2" />
              Payments
            </TabsTrigger>
            <TabsTrigger value="workflows">
              <Zap className="h-4 w-4 mr-2" />
              Workflows
            </TabsTrigger>
            <TabsTrigger value="logs">
              <Activity className="h-4 w-4 mr-2" />
              Logs
            </TabsTrigger>
          </TabsList>

          <TabsContent value="api-keys">
            <APIKeysTab />
          </TabsContent>

          <TabsContent value="webhooks">
            <WebhooksTab />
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
