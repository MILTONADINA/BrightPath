import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, AlertCircle } from "lucide-react";
import type { OnboardingStepProps } from "@/types/onboarding";
import { MPesaIntegration } from "./integrations/MPesaIntegration";
import { SMSIntegration } from "./integrations/SMSIntegration";
import { WhatsAppIntegration } from "./integrations/WhatsAppIntegration";
import { EmailIntegration } from "./integrations/EmailIntegration";

export function IntegrationsStep({ onNext, onSkip, correlationId }: OnboardingStepProps) {
  const [completedIntegrations, setCompletedIntegrations] = useState<Set<string>>(new Set());

  const handleIntegrationComplete = (integration: string) => {
    setCompletedIntegrations((prev) => new Set(prev).add(integration));
  };

  const allIntegrations = ["mpesa", "sms", "whatsapp", "email"];
  const hasAnyComplete = completedIntegrations.size > 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Connect Integrations</CardTitle>
          <CardDescription>
            Connect payment and communication channels. You can set up as many or as few as needed.
          </CardDescription>
          <div className="flex gap-2 pt-2">
            {allIntegrations.map((integration) => (
              <Badge
                key={integration}
                variant={completedIntegrations.has(integration) ? "default" : "outline"}
              >
                {completedIntegrations.has(integration) && (
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                )}
                {integration.toUpperCase()}
              </Badge>
            ))}
          </div>
        </CardHeader>
      </Card>

      <Tabs defaultValue="mpesa" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="mpesa" className="relative">
            M-Pesa
            {completedIntegrations.has("mpesa") && (
              <CheckCircle2 className="h-3 w-3 absolute top-1 right-1 text-primary" />
            )}
          </TabsTrigger>
          <TabsTrigger value="sms" className="relative">
            SMS
            {completedIntegrations.has("sms") && (
              <CheckCircle2 className="h-3 w-3 absolute top-1 right-1 text-primary" />
            )}
          </TabsTrigger>
          <TabsTrigger value="whatsapp" className="relative">
            WhatsApp
            {completedIntegrations.has("whatsapp") && (
              <CheckCircle2 className="h-3 w-3 absolute top-1 right-1 text-primary" />
            )}
          </TabsTrigger>
          <TabsTrigger value="email" className="relative">
            Email
            {completedIntegrations.has("email") && (
              <CheckCircle2 className="h-3 w-3 absolute top-1 right-1 text-primary" />
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="mpesa">
          <MPesaIntegration
            onComplete={() => handleIntegrationComplete("mpesa")}
            correlationId={correlationId}
          />
        </TabsContent>

        <TabsContent value="sms">
          <SMSIntegration
            onComplete={() => handleIntegrationComplete("sms")}
            correlationId={correlationId}
          />
        </TabsContent>

        <TabsContent value="whatsapp">
          <WhatsAppIntegration
            onComplete={() => handleIntegrationComplete("whatsapp")}
            correlationId={correlationId}
          />
        </TabsContent>

        <TabsContent value="email">
          <EmailIntegration
            onComplete={() => handleIntegrationComplete("email")}
            correlationId={correlationId}
          />
        </TabsContent>
      </Tabs>

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {hasAnyComplete ? (
                <>
                  <CheckCircle2 className="h-5 w-5 text-primary" />
                  <span className="text-sm text-muted-foreground">
                    {completedIntegrations.size} of {allIntegrations.length} integrations configured
                  </span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-5 w-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">
                    No integrations configured yet
                  </span>
                </>
              )}
            </div>
            <div className="flex gap-2">
              {onSkip && (
                <Button variant="outline" onClick={() => onSkip("Will integrate later")}>
                  Skip for Now
                </Button>
              )}
              <Button onClick={onNext}>
                Continue
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
