import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import Box from "@mui/material/Box";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import SettingsIcon from "@mui/icons-material/Settings";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ErrorState } from "@/components/shared/ErrorState";
import { PaymentGatewaySettings } from "./PaymentGatewaySettings";
import { useState } from "react";
import { useMpesaSettings } from "@/hooks/useIntegrations";
import { fetchSmsSettings, fetchWhatsappSettings } from "@/lib/api/settings";
import {
  CONNECTED_INTEGRATIONS,
  INTEGRATION_SETTINGS_ROUTE,
  UNAVAILABLE_INTEGRATIONS,
  deriveIntegrationStatus,
  integrationStatusLabel,
  type IntegrationDescriptor,
  type IntegrationStatus,
} from "./integrationStatus";

interface IntegrationCard extends IntegrationDescriptor {
  status: IntegrationStatus;
}

/**
 * Settings → Integrations.
 *
 * INV-TRUTH-002 / INV-TRUTH-003. Every card here used to carry hardcoded
 * `enabled` / `configured` booleans: M-Pesa and the three AI tools were literal
 * `true`, so a tenant that had never entered an M-Pesa credential saw
 * "M-Pesa · Active" with the toggle ON. The toggle had no `onCheckedChange` and
 * the "Configure" button had no `onClick`, so neither did anything when
 * operated. Statuses are now read from the tenant's own settings rows, the dead
 * toggle is gone (this tab owns no enablement mutation — enablement is set on
 * the configuration screen), and "Configure" navigates there.
 */
export function IntegrationSettings() {
  const navigate = useNavigate();
  const [showPaymentSettings, setShowPaymentSettings] = useState(false);

  const mpesa = useMpesaSettings();
  const sms = useQuery({ queryKey: ["sms-settings"], queryFn: fetchSmsSettings });
  const whatsapp = useQuery({ queryKey: ["whatsapp-settings"], queryFn: fetchWhatsappSettings });

  const statusById: Record<string, IntegrationStatus> = {
    mpesa: deriveIntegrationStatus(mpesa.data, mpesa.data?.is_enabled),
    africas_talking: deriveIntegrationStatus(sms.data, sms.data?.is_active),
    whatsapp: deriveIntegrationStatus(whatsapp.data, whatsapp.data?.is_active),
  };

  const integrations: IntegrationCard[] = [
    ...CONNECTED_INTEGRATIONS.map((i) => ({ ...i, status: statusById[i.id] })),
    ...UNAVAILABLE_INTEGRATIONS.map((i) => ({ ...i, status: 'unavailable' as const })),
  ];
  const categories = Array.from(new Set(integrations.map((i) => i.category)));

  // INV-TRUTH-002: a settings-service outage is not evidence that an integration
  // is off (nor that it is on). While any of the three lookups is failing we
  // report no statuses at all.
  const settingsError = mpesa.error || sms.error || whatsapp.error;
  const isLoadingStatuses = mpesa.isLoading || sms.isLoading || whatsapp.isLoading;

  const retryStatuses = () => {
    void mpesa.refetch();
    void sms.refetch();
    void whatsapp.refetch();
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Payment Gateway Settings Section */}
      <Card>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CreditCardIcon sx={{ height: 20, width: 20 }} />
                Payment Gateways
              </CardTitle>
              <CardDescription>
                Configure M-Pesa and Stripe for online payments
              </CardDescription>
            </div>
            <Button
              variant="outline"
              onClick={() => setShowPaymentSettings(!showPaymentSettings)}
            >
              {showPaymentSettings ? "Hide" : "Configure"}
            </Button>
          </Box>
        </CardHeader>
      </Card>

      {showPaymentSettings && <PaymentGatewaySettings />}

      {settingsError ? (
        <ErrorState
          error={settingsError}
          title="Integration status unavailable"
          message="We could not read this school's integration settings, so no integration status can be shown. Please retry."
          retry={retryStatuses}
        />
      ) : (
        categories.map((category) => (
          <Box key={category} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600 }}>{category}</Box>
            <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
              {integrations
                .filter((i) => i.category === category)
                .map((integration) => {
                  const isConnectable = integration.status !== 'unavailable';
                  const pending = isConnectable && isLoadingStatuses;
                  const badgeLabel = pending
                    ? 'Checking…'
                    : integrationStatusLabel(integration.status);
                  return (
                    <Card key={integration.id}>
                      <CardHeader>
                        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                            <Box sx={{ fontSize: '1.875rem' }}>{integration.icon}</Box>
                            <div>
                              <CardTitle sx={{ fontSize: '1rem' }}>{integration.name}</CardTitle>
                              <CardDescription sx={{ fontSize: '0.875rem' }}>
                                {integration.description}
                              </CardDescription>
                            </div>
                          </Box>
                          <Badge
                            variant={integration.status === 'active' && !pending ? "default" : "secondary"}
                          >
                            {integration.status === 'active' && !pending ? (
                              <CheckIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                            ) : (
                              <CloseIcon sx={{ height: 12, width: 12, mr: 0.5 }} />
                            )}
                            {badgeLabel}
                          </Badge>
                        </Box>
                      </CardHeader>
                      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                        <Box sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
                          {isConnectable
                            ? 'Credentials and on/off are managed on the Integrations screen.'
                            : 'No configuration ships for this integration yet.'}
                        </Box>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={!isConnectable}
                          onClick={
                            isConnectable
                              ? () => { void navigate(INTEGRATION_SETTINGS_ROUTE); }
                              : undefined
                          }
                          sx={{ width: '100%' }}
                        >
                          <SettingsIcon sx={{ mr: 1, height: 16, width: 16 }} />
                          {isConnectable ? 'Configure' : 'Not available yet'}
                        </Button>
                      </CardContent>
                    </Card>
                  );
                })}
            </Box>
          </Box>
        ))
      )}
    </Box>
  );
}
