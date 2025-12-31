import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { OnboardingStepProps } from "@/types/onboarding";
import { MPesaIntegration } from "./integrations/MPesaIntegration";
import { SMSIntegration } from "./integrations/SMSIntegration";
import { WhatsAppIntegration } from "./integrations/WhatsAppIntegration";
import { EmailIntegration } from "./integrations/EmailIntegration";
import { StripeIntegration } from "./integrations/StripeIntegration";
import { BankAccountIntegration } from "./integrations/BankAccountIntegration";
import { AirtelMoneyIntegration } from "./integrations/AirtelMoneyIntegration";
import { MTNMoMoIntegration } from "./integrations/MTNMoMoIntegration";
import { AfricanPaymentGatewayIntegration } from "./integrations/AfricanPaymentGatewayIntegration";

export function IntegrationsStep({ onNext, onSkip, correlationId }: OnboardingStepProps) {
  const [completedIntegrations, setCompletedIntegrations] = useState<Set<string>>(new Set());

  const handleIntegrationComplete = (integration: string) => {
    setCompletedIntegrations((prev) => new Set(prev).add(integration));
  };

  const allIntegrations = [
    "mpesa",
    "airtel_money",
    "mtn_momo",
    "flutterwave_paystack",
    "sms",
    "whatsapp",
    "email",
    "stripe",
    "bank_account",
  ];
  const hasAnyComplete = completedIntegrations.size > 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Connect Integrations</CardTitle>
          <CardDescription>
            Connect African payment and communication channels. You can set up as many or as few as needed.
          </CardDescription>
          <div className="flex flex-wrap gap-2 pt-2">
            {allIntegrations.map((integration) => (
              <Badge
                key={integration}
                variant={completedIntegrations.has(integration) ? "default" : "outline"}
              >
                {completedIntegrations.has(integration) && (
                  <CheckCircleIcon className="h-3 w-3 mr-1" />
                )}
                {integration.replace("_", " ").toUpperCase()}
              </Badge>
            ))}
          </div>
        </CardHeader>
      </Card>

      <Tabs defaultValue="mpesa" className="w-full">
        <TabsList className="grid w-full grid-cols-3 lg:grid-cols-5 gap-1">
          <TabsTrigger value="mpesa" className="relative text-xs">
            M-Pesa
            {completedIntegrations.has("mpesa") && (
              <CheckCircleIcon className="h-3 w-3 absolute top-1 right-1 text-primary" />
            )}
          </TabsTrigger>
          <TabsTrigger value="airtel_money" className="relative text-xs">
            Airtel
            {completedIntegrations.has("airtel_money") && (
              <CheckCircleIcon className="h-3 w-3 absolute top-1 right-1 text-primary" />
            )}
          </TabsTrigger>
          <TabsTrigger value="mtn_momo" className="relative text-xs">
            MTN
            {completedIntegrations.has("mtn_momo") && (
              <CheckCircleIcon className="h-3 w-3 absolute top-1 right-1 text-primary" />
            )}
          </TabsTrigger>
          <TabsTrigger value="flutterwave_paystack" className="relative text-xs">
            Flutterwave/P
            {completedIntegrations.has("flutterwave_paystack") && (
              <CheckCircleIcon className="h-3 w-3 absolute top-1 right-1 text-primary" />
            )}
          </TabsTrigger>
          <TabsTrigger value="stripe" className="relative text-xs">
            Card (Stripe)
            {completedIntegrations.has("stripe") && (
              <CheckCircleIcon className="h-3 w-3 absolute top-1 right-1 text-primary" />
            )}
          </TabsTrigger>
        </TabsList>
        <TabsList className="grid w-full grid-cols-4 gap-1 mt-2">
          <TabsTrigger value="sms" className="relative text-xs">
            SMS
            {completedIntegrations.has("sms") && (
              <CheckCircleIcon className="h-3 w-3 absolute top-1 right-1 text-primary" />
            )}
          </TabsTrigger>
          <TabsTrigger value="whatsapp" className="relative text-xs">
            WhatsApp
            {completedIntegrations.has("whatsapp") && (
              <CheckCircleIcon className="h-3 w-3 absolute top-1 right-1 text-primary" />
            )}
          </TabsTrigger>
          <TabsTrigger value="email" className="relative text-xs">
            Email
            {completedIntegrations.has("email") && (
              <CheckCircleIcon className="h-3 w-3 absolute top-1 right-1 text-primary" />
            )}
          </TabsTrigger>
          <TabsTrigger value="bank_account" className="relative text-xs">
            Bank
            {completedIntegrations.has("bank_account") && (
              <CheckCircleIcon className="h-3 w-3 absolute top-1 right-1 text-primary" />
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="mpesa">
          <MPesaIntegration
            onComplete={() => handleIntegrationComplete("mpesa")}
            correlationId={correlationId}
          />
        </TabsContent>

        <TabsContent value="airtel_money">
          <AirtelMoneyIntegration
            onComplete={() => handleIntegrationComplete("airtel_money")}
            correlationId={correlationId}
          />
        </TabsContent>

        <TabsContent value="mtn_momo">
          <MTNMoMoIntegration
            onComplete={() => handleIntegrationComplete("mtn_momo")}
            correlationId={correlationId}
          />
        </TabsContent>

        <TabsContent value="flutterwave_paystack">
          <AfricanPaymentGatewayIntegration
            onComplete={() => handleIntegrationComplete("flutterwave_paystack")}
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

        <TabsContent value="stripe">
          <StripeIntegration
            onComplete={() => handleIntegrationComplete("stripe")}
            correlationId={correlationId}
          />
        </TabsContent>

        <TabsContent value="bank_account">
          <BankAccountIntegration
            onComplete={() => handleIntegrationComplete("bank_account")}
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
                  <CheckCircleIcon className="h-5 w-5 text-primary" />
                  <span className="text-sm text-muted-foreground">
                    {completedIntegrations.size} of {allIntegrations.length} integrations configured
                  </span>
                </>
              ) : (
                <>
                  <ErrorIcon className="h-5 w-5 text-muted-foreground" />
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
