/**
 * Payment Gateway Settings Page
 * Configure M-Pesa and Stripe payment gateways
 */

import PaymentIcon from "@mui/icons-material/Payment";
import { ErrorState } from "@/components/shared/ErrorState";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import PhoneAndroidIcon from "@mui/icons-material/PhoneAndroid";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { usePaymentGatewaySettings } from "@/hooks/usePaymentGatewaySettings";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

export default function PaymentGatewaySettingsPage() {
  const { t } = useTranslation('pages');
  const { 
    mpesaSettings, 
    stripeSettings, 
    isLoading, 
    isTesting,
    mpesaConfigured, 
    stripeConfigured,
    testMpesaConnection,
    testStripeConnection, error } = usePaymentGatewaySettings();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Payment Gateways" description="Configure payment integrations" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>M-Pesa</CardTitle>
            <PhoneAndroidIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent>
            <Badge className={mpesaSettings.is_enabled ? "bg-green-100 text-green-800" : "bg-gray-100"}>
              {mpesaSettings.is_enabled ? "Enabled" : "Disabled"}
            </Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Stripe</CardTitle>
            <CreditCardIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent>
            <Badge className={stripeSettings.is_enabled ? "bg-green-100 text-green-800" : "bg-gray-100"}>
              {stripeSettings.is_enabled ? "Enabled" : "Disabled"}
            </Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>M-Pesa Mode</CardTitle>
            <PaymentIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{mpesaSettings.is_sandbox ? "Sandbox" : "Live"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Stripe Mode</CardTitle>
            <PaymentIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.125rem', fontWeight: 700 }}>{stripeSettings.is_test_mode ? "Test" : "Live"}</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(2, 1fr)' } ,  display: 'grid', gap: 3 }}>
        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PhoneAndroidIcon sx={{ height: 20, width: 20, color: 'success.main' }} />
              <CardTitle>M-Pesa Configuration</CardTitle>
            </Box>
            <CardDescription>Safaricom M-Pesa integration</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Shortcode</Box>
              <Box component="span" sx={{ fontFamily: 'monospace' }}>{mpesaSettings.shortcode || "-"}</Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Consumer Key</Box>
              <Box component="span" sx={{ fontFamily: 'monospace' }}>{mpesaSettings.consumer_key ? "****" + mpesaSettings.consumer_key.slice(-4) : "-"}</Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Configured</Box>
              {mpesaConfigured ? <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} /> : <Box component="span" sx={{ color: 'error.main' }}>No</Box>}
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1 }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Mode</Box>
              <Badge className={mpesaSettings.is_sandbox ? "bg-yellow-100 text-yellow-800" : "bg-green-100 text-green-800"}>
                {mpesaSettings.is_sandbox ? "Sandbox" : "Production"}
              </Badge>
            </Box>
            <Button onClick={() => testMpesaConnection()} disabled={!mpesaConfigured || isTesting === "mpesa"} sx={{ width: '100%', mt: 2 }}>
              {isTesting === "mpesa" ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : null}
              Test Connection
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CreditCardIcon sx={{ height: 20, width: 20, color: 'secondary.main' }} />
              <CardTitle>Stripe Configuration</CardTitle>
            </Box>
            <CardDescription>Card payments via Stripe</CardDescription>
          </CardHeader>
          <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Publishable Key</Box>
              <Box component="span" sx={{ fontFamily: 'monospace' }}>{stripeSettings.publishable_key ? stripeSettings.publishable_key.slice(0, 10) + "..." : "-"}</Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Secret Key</Box>
              <Box component="span" sx={{ fontFamily: 'monospace' }}>{stripeSettings.secret_key ? "****" + stripeSettings.secret_key.slice(-4) : "-"}</Box>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Configured</Box>
              {stripeConfigured ? <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} /> : <Box component="span" sx={{ color: 'error.main' }}>No</Box>}
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 1 }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>Mode</Box>
              <Badge className={stripeSettings.is_test_mode ? "bg-yellow-100 text-yellow-800" : "bg-green-100 text-green-800"}>
                {stripeSettings.is_test_mode ? "Test" : "Live"}
              </Badge>
            </Box>
            <Button onClick={() => testStripeConnection()} disabled={!stripeConfigured || isTesting === "stripe"} sx={{ width: '100%', mt: 2 }}>
              {isTesting === "stripe" ? <CircularProgress sx={{ height: 16, width: 16, mr: 1 }} /> : null}
              Test Connection
            </Button>
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}
