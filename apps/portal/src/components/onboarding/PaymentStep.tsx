import { useState, useEffect, useCallback } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/hooks/useToast";
import { useAuth } from "@/contexts/AuthContext";
import {
  generateSubscriptionInvoice,
  initiateMpesaPayment,
  processBankTransfer,
  createStripePaymentIntent,
} from "@/lib/services/edgeFunctionService";
import { getPlatformStripeSettings, getCurrentProfile } from "@/lib/api/payments";
import { subscribeToPlan } from "@/lib/entitlements/planService";
import { Box } from "@mui/material";
import { CardPaymentForm, MpesaPaymentForm, BankTransferForm } from "./PaymentMethodForms";

interface PaymentStepProps {
  onNext: () => void;
  onBack: () => void;
  planId: string;
  planDetails?: {
    name: string;
    pricing: {
      monthly?: number;
      annual?: number;
      base_monthly?: number;
      base_annual?: number;
    };
  };
}

export function PaymentStep({ onNext, onBack, planId, planDetails }: PaymentStepProps) {
  const [paymentMethod, setPaymentMethod] = useState<"card" | "mpesa" | "bank">("card");
  const [isProcessing, setIsProcessing] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [bankDetails, setBankDetails] = useState({ accountName: "", accountNumber: "", bank: "" });
  const [stripeClientSecret, setStripeClientSecret] = useState<string | null>(null);
  const [stripePublishableKey, setStripePublishableKey] = useState<string | null>(null);
  const [stripeInitializing, setStripeInitializing] = useState(false);
  const [stripeError, setStripeError] = useState<string | null>(null);
  const { toast } = useToast();
  const { profile } = useAuth();

  const amount = planDetails?.pricing?.base_monthly || planDetails?.pricing?.monthly || 0;

  const handlePayment = async () => {
    if (!profile?.tenant_id) {
      toast({ title: "Error", description: "Tenant information not found. Please try again.", variant: "destructive" });
      return;
    }

    setIsProcessing(true);

    try {
      if (paymentMethod === "mpesa") {
        await handleMpesaPayment();
      } else if (paymentMethod === "bank") {
        await handleBankPayment();
      } else {
        await handleCardPayment();
      }
    } catch (error) {
      toast({ title: "Payment Failed", description: error instanceof Error ? error.message : "An error occurred", variant: "destructive" });
      setIsProcessing(false);
    }
  };

  const handleMpesaPayment = async () => {
    if (!phoneNumber || phoneNumber.length < 10) {
      toast({ title: "Invalid phone number", description: "Please enter a valid M-Pesa phone number", variant: "destructive" });
      setIsProcessing(false);
      return;
    }

    let phone = phoneNumber.replace(/\s/g, "");
    if (phone.startsWith("0")) phone = "254" + phone.substring(1);
    else if (!phone.startsWith("254")) phone = "254" + phone;

    await subscribeToPlan(profile!.tenant_id!, planId, false);

    let invoiceData: { invoice?: { id: string } } | null = null;
    try {
      invoiceData = await generateSubscriptionInvoice({
        planInstanceId: planId,
        billingPeriodStart: new Date().toISOString(),
        billingPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      });
    } catch (invoiceError) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.warn("Invoice generation failed, proceeding with subscription:", invoiceError);
    }

    const invoiceId = invoiceData?.invoice?.id;
    if (invoiceId) {
      let mpesaData: { CheckoutRequestID?: string } | null = null;
      try { mpesaData = await initiateMpesaPayment({ invoiceId, phoneNumber: phone, amount: Math.ceil(amount) }, `${Date.now()}-${Math.random().toString(36).substring(7)}`); } catch { /* handled below */ }

      if (!mpesaData?.CheckoutRequestID) {
        toast({ title: "Subscription Created", description: "Subscription created but payment initiation failed. You can complete payment later." });
        onNext();
        return;
      }

      toast({ title: "M-Pesa Payment Initiated", description: "Please check your phone and complete the payment" });
      setTimeout(() => onNext(), 2000);
      return;
    }

    toast({ title: "Subscription Created", description: "Payment will be processed later" });
    onNext();
  };

  const handleBankPayment = async () => {
    if (!bankDetails.accountName || !bankDetails.accountNumber || !bankDetails.bank) {
      toast({ title: "Invalid bank details", description: "Please fill in all bank transfer details", variant: "destructive" });
      setIsProcessing(false);
      return;
    }

    await subscribeToPlan(profile!.tenant_id!, planId, false);

    const idempotencyKey = `bank-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    let transferData: { success?: boolean; transferRequest?: { reference_number: string } } | null = null;
    let transferError: Error | null = null;
    try {
      transferData = await processBankTransfer({ subscriptionId: planId, amount, currency: "KES", userBankName: bankDetails.bank, userAccountName: bankDetails.accountName, userAccountNumber: bankDetails.accountNumber }, idempotencyKey);
    } catch (err) { transferError = err instanceof Error ? err : new Error(String(err)); }

    if (transferError || !transferData?.success) {
      toast({ title: "Request Failed", description: transferError?.message || "Failed to process bank transfer request. Please try again.", variant: "destructive" });
      setIsProcessing(false);
      return;
    }

    toast({ title: "Bank Transfer Instructions Sent", description: `Payment instructions sent to your email. Reference: ${transferData.transferRequest.reference_number}` });
    onNext();
  };

  const handleCardPayment = async () => {
    await subscribeToPlan(profile!.tenant_id!, planId, false);

    let invoiceData: { invoice?: { id: string } } | null = null;
    let invoiceError: Error | null = null;
    try {
      invoiceData = await generateSubscriptionInvoice({ planInstanceId: planId, billingPeriodStart: new Date().toISOString(), billingPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() });
    } catch (err) { invoiceError = err instanceof Error ? err : new Error(String(err)); }

    if (invoiceError || !invoiceData?.invoice?.id) {
      toast({ title: "Subscription Created", description: "Payment processing unavailable. Please complete payment later." });
      onNext();
      return;
    }

    let stripeData: { client_secret?: string } | null = null;
    let stripeErr: Error | null = null;
    try { stripeData = await createStripePaymentIntent({ amount: Math.ceil(amount * 100), currency: "kes", invoice_id: invoiceData.invoice.id }); } catch (err) { stripeErr = err instanceof Error ? err : new Error(String(err)); }

    if (stripeErr || !stripeData?.client_secret) {
      toast({ title: "Payment Gateway Not Configured", description: "Stripe is not configured. Subscription created but payment must be completed later." });
      onNext();
      return;
    }

    toast({ title: "Payment Processing", description: "Please complete payment using the provided link or complete it later." });
    onNext();
  };

  const initializeStripe = useCallback(async () => {
    setStripeInitializing(true);
    setStripeError(null);

    try {
      const currentProfile = await getCurrentProfile();
      if (!currentProfile?.tenant_id) throw new Error("User profile not found");

      const platformSettings = await getPlatformStripeSettings();
      if (!platformSettings || !platformSettings.enabled) throw new Error("Card payments are not currently available. Please contact support or choose bank transfer.");

      await subscribeToPlan(currentProfile.tenant_id, planId, false);
      const invoiceData = await generateSubscriptionInvoice({ planInstanceId: planId, billingPeriodStart: new Date().toISOString(), billingPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() });
      if (!invoiceData?.invoice?.id) throw new Error("Failed to generate invoice");

      const paymentIntentData = await createStripePaymentIntent({ invoiceId: invoiceData.invoice.id, amount: Math.ceil(amount * 100), currency: "kes", description: `${planDetails?.name} subscription` });
      if (!paymentIntentData?.clientSecret) throw new Error("Failed to create payment intent");

      setStripeClientSecret(paymentIntentData.clientSecret);
      setStripePublishableKey(platformSettings.publishable_key);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to initialize payment";
      setStripeError(errorMessage);
      toast({ title: "Payment Initialization Failed", description: errorMessage, variant: "destructive" });
    } finally {
      setStripeInitializing(false);
    }
  }, [amount, planDetails?.name, planId, toast]);

  useEffect(() => {
    if (paymentMethod === "card" && planDetails) initializeStripe();
  }, [paymentMethod, planDetails, initializeStripe]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ textAlign: 'center' }}>
        <Box component="h2" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Complete Payment</Box>
        <Box component="p" sx={{ color: 'text.secondary', mt: 1 }}>Choose your payment method to activate {planDetails?.name || "your plan"}</Box>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle>Payment Details</CardTitle>
          <CardDescription>Amount: {amount.toLocaleString()} KES/month</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <RadioGroup value={paymentMethod} onValueChange={(value) => setPaymentMethod(value as "card" | "mpesa" | "bank")}>
            <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
              <RadioGroupItem value="card" id="card" />
              <Label htmlFor="card" sx={{ display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer' }}><CreditCardIcon sx={{ height: 16, width: 16 }} />Credit/Debit Card</Label>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
              <RadioGroupItem value="mpesa" id="mpesa" />
              <Label htmlFor="mpesa" sx={{ display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer' }}><SmartphoneIcon sx={{ height: 16, width: 16 }} />M-Pesa</Label>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
              <RadioGroupItem value="bank" id="bank" />
              <Label htmlFor="bank" sx={{ display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer' }}><CreditCardIcon sx={{ height: 16, width: 16 }} />Bank Transfer</Label>
            </Box>
          </RadioGroup>

          {paymentMethod === "card" && (
            <CardPaymentForm
              stripeClientSecret={stripeClientSecret}
              stripePublishableKey={stripePublishableKey}
              stripeInitializing={stripeInitializing}
              stripeError={stripeError}
              amount={amount}
              onSuccess={() => { toast({ title: "Payment Successful", description: "Your subscription has been activated!" }); setTimeout(() => onNext(), 1500); }}
              onError={(error) => { toast({ title: "Payment Failed", description: error, variant: "destructive" }); }}
            />
          )}
          {paymentMethod === "mpesa" && <MpesaPaymentForm phoneNumber={phoneNumber} onPhoneChange={setPhoneNumber} />}
          {paymentMethod === "bank" && <BankTransferForm bankDetails={bankDetails} onBankDetailsChange={setBankDetails} />}
        </CardContent>
      </Card>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 3 }}>
        <Button variant="outline" onClick={onBack} disabled={isProcessing}>Back</Button>
        <Button onClick={handlePayment} disabled={isProcessing}>
          {isProcessing ? (<><CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />Processing...</>) : `Pay ${amount.toLocaleString()} KES`}
        </Button>
      </Box>
    </Box>
  );
}
