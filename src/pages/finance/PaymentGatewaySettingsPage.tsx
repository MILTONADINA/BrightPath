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
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
    <div className="space-y-6">
      <PageHeader title="Payment Gateways" description="Configure payment integrations" />

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">M-Pesa</CardTitle>
            <PhoneAndroidIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <Badge className={mpesaSettings.is_enabled ? "bg-green-100 text-green-800" : "bg-gray-100"}>
              {mpesaSettings.is_enabled ? "Enabled" : "Disabled"}
            </Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Stripe</CardTitle>
            <CreditCardIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <Badge className={stripeSettings.is_enabled ? "bg-green-100 text-green-800" : "bg-gray-100"}>
              {stripeSettings.is_enabled ? "Enabled" : "Disabled"}
            </Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">M-Pesa Mode</CardTitle>
            <PaymentIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-lg font-bold">{mpesaSettings.is_sandbox ? "Sandbox" : "Live"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Stripe Mode</CardTitle>
            <PaymentIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-lg font-bold">{stripeSettings.is_test_mode ? "Test" : "Live"}</div></CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <PhoneAndroidIcon className="h-5 w-5 text-green-500" />
              <CardTitle>M-Pesa Configuration</CardTitle>
            </div>
            <CardDescription>Safaricom M-Pesa integration</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Shortcode</span>
              <span className="font-mono">{mpesaSettings.shortcode || "-"}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Consumer Key</span>
              <span className="font-mono">{mpesaSettings.consumer_key ? "****" + mpesaSettings.consumer_key.slice(-4) : "-"}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Configured</span>
              {mpesaConfigured ? <CheckCircleIcon className="h-5 w-5 text-green-500" /> : <span className="text-red-500">No</span>}
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Mode</span>
              <Badge className={mpesaSettings.is_sandbox ? "bg-yellow-100 text-yellow-800" : "bg-green-100 text-green-800"}>
                {mpesaSettings.is_sandbox ? "Sandbox" : "Production"}
              </Badge>
            </div>
            <Button onClick={() => testMpesaConnection()} disabled={!mpesaConfigured || isTesting === "mpesa"} className="w-full mt-4">
              {isTesting === "mpesa" ? <CircularProgress className="h-4 w-4 mr-2" /> : null}
              Test Connection
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CreditCardIcon className="h-5 w-5 text-purple-500" />
              <CardTitle>Stripe Configuration</CardTitle>
            </div>
            <CardDescription>Card payments via Stripe</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Publishable Key</span>
              <span className="font-mono">{stripeSettings.publishable_key ? stripeSettings.publishable_key.slice(0, 10) + "..." : "-"}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Secret Key</span>
              <span className="font-mono">{stripeSettings.secret_key ? "****" + stripeSettings.secret_key.slice(-4) : "-"}</span>
            </div>
            <div className="flex justify-between py-2 border-b">
              <span className="text-muted-foreground">Configured</span>
              {stripeConfigured ? <CheckCircleIcon className="h-5 w-5 text-green-500" /> : <span className="text-red-500">No</span>}
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Mode</span>
              <Badge className={stripeSettings.is_test_mode ? "bg-yellow-100 text-yellow-800" : "bg-green-100 text-green-800"}>
                {stripeSettings.is_test_mode ? "Test" : "Live"}
              </Badge>
            </div>
            <Button onClick={() => testStripeConnection()} disabled={!stripeConfigured || isTesting === "stripe"} className="w-full mt-4">
              {isTesting === "stripe" ? <CircularProgress className="h-4 w-4 mr-2" /> : null}
              Test Connection
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
