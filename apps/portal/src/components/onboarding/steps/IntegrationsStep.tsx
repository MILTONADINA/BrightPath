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
import { Box } from "@mui/material";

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
    <Box sx={{ maxWidth: '4xl', mx: 'auto', display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Card>
        <CardHeader>
          <CardTitle>Connect Integrations</CardTitle>
          <CardDescription>
            Connect African payment and communication channels. You can set up as many or as few as needed.
            Status below reflects only configurations completed during this visit.
          </CardDescription>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, pt: 1 }}>
            {allIntegrations.map((integration) => (
              <Badge
                key={integration}
                variant={completedIntegrations.has(integration) ? "default" : "outline"}
              >
                {completedIntegrations.has(integration) && (
                  <CheckCircleIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                )}
                {integration.replace("_", " ").toUpperCase()}
              </Badge>
            ))}
          </Box>
        </CardHeader>
      </Card>

      <Tabs defaultValue="mpesa" sx={{ width: '100%' }}>
        <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: { lg: 'repeat(5, 1fr)' }, gap: 0.5 }}>
          <TabsTrigger value="mpesa" sx={{ position: 'relative', fontSize: '0.75rem' }}>
            M-Pesa
            {completedIntegrations.has("mpesa") && (
              <CheckCircleIcon sx={{ height: 12, width: 12, position: 'absolute', top: 4, right: 4, color: 'primary.main' }} />
            )}
          </TabsTrigger>
          <TabsTrigger value="airtel_money" sx={{ position: 'relative', fontSize: '0.75rem' }}>
            Airtel
            {completedIntegrations.has("airtel_money") && (
              <CheckCircleIcon sx={{ height: 12, width: 12, position: 'absolute', top: 4, right: 4, color: 'primary.main' }} />
            )}
          </TabsTrigger>
          <TabsTrigger value="mtn_momo" sx={{ position: 'relative', fontSize: '0.75rem' }}>
            MTN
            {completedIntegrations.has("mtn_momo") && (
              <CheckCircleIcon sx={{ height: 12, width: 12, position: 'absolute', top: 4, right: 4, color: 'primary.main' }} />
            )}
          </TabsTrigger>
          <TabsTrigger value="flutterwave_paystack" sx={{ position: 'relative', fontSize: '0.75rem' }}>
            Flutterwave/P
            {completedIntegrations.has("flutterwave_paystack") && (
              <CheckCircleIcon sx={{ height: 12, width: 12, position: 'absolute', top: 4, right: 4, color: 'primary.main' }} />
            )}
          </TabsTrigger>
          <TabsTrigger value="stripe" sx={{ position: 'relative', fontSize: '0.75rem' }}>
            Card (Stripe)
            {completedIntegrations.has("stripe") && (
              <CheckCircleIcon sx={{ height: 12, width: 12, position: 'absolute', top: 4, right: 4, color: 'primary.main' }} />
            )}
          </TabsTrigger>
        </TabsList>
        <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(4, 1fr)', gap: 0.5, mt: 1 }}>
          <TabsTrigger value="sms" sx={{ position: 'relative', fontSize: '0.75rem' }}>
            SMS
            {completedIntegrations.has("sms") && (
              <CheckCircleIcon sx={{ height: 12, width: 12, position: 'absolute', top: 4, right: 4, color: 'primary.main' }} />
            )}
          </TabsTrigger>
          <TabsTrigger value="whatsapp" sx={{ position: 'relative', fontSize: '0.75rem' }}>
            WhatsApp
            {completedIntegrations.has("whatsapp") && (
              <CheckCircleIcon sx={{ height: 12, width: 12, position: 'absolute', top: 4, right: 4, color: 'primary.main' }} />
            )}
          </TabsTrigger>
          <TabsTrigger value="email" sx={{ position: 'relative', fontSize: '0.75rem' }}>
            Email
            {completedIntegrations.has("email") && (
              <CheckCircleIcon sx={{ height: 12, width: 12, position: 'absolute', top: 4, right: 4, color: 'primary.main' }} />
            )}
          </TabsTrigger>
          <TabsTrigger value="bank_account" sx={{ position: 'relative', fontSize: '0.75rem' }}>
            Bank
            {completedIntegrations.has("bank_account") && (
              <CheckCircleIcon sx={{ height: 12, width: 12, position: 'absolute', top: 4, right: 4, color: 'primary.main' }} />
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
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {hasAnyComplete ? (
                <>
                  <CheckCircleIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
                  <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {completedIntegrations.size} of {allIntegrations.length} integrations configured in this session
                  </Box>
                </>
              ) : (
                <>
                  <ErrorIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
                  <Box component="span" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    No integrations configured in this session
                  </Box>
                </>
              )}
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              {onSkip && (
                <Button variant="outline" onClick={() => onSkip("Will integrate later")}>
                  Skip for Now
                </Button>
              )}
              <Button onClick={onNext}>
                Continue
              </Button>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
