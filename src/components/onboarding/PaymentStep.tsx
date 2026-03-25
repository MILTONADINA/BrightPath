import { useState, useEffect, useCallback } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import ErrorIcon from "@mui/icons-material/Error";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { StripeProvider } from "@/components/payments/StripeProvider";
import { StripeCardForm } from "@/components/payments/StripeCardForm";
import { Box } from "@mui/material";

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

  const handlePayment = async () => {
    if (!profile?.tenant_id) {
      toast({
        title: "Error",
        description: "Tenant information not found. Please try again.",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);

    try {
      const amount = planDetails?.pricing?.base_monthly || planDetails?.pricing?.monthly || 0;

      if (paymentMethod === "mpesa") {
        if (!phoneNumber || phoneNumber.length < 10) {
          toast({
            title: "Invalid phone number",
            description: "Please enter a valid M-Pesa phone number",
            variant: "destructive",
          });
          setIsProcessing(false);
          return;
        }

        // Format phone number
        let phone = phoneNumber.replace(/\s/g, "");
        if (phone.startsWith("0")) {
          phone = "254" + phone.substring(1);
        } else if (!phone.startsWith("254")) {
          phone = "254" + phone;
        }

        // First, subscribe to plan (creates subscription)
        await subscribeToPlan(profile.tenant_id, planId, false);

        // Generate invoice for subscription
        let invoiceData: { invoice?: { id: string } } | null = null;
        try {
          invoiceData = await generateSubscriptionInvoice({
            planInstanceId: planId,
            billingPeriodStart: new Date().toISOString(),
            billingPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          });
        } catch (invoiceError) {
          // If invoice generation fails, still proceed with subscription (invoice will be generated later)
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.warn("Invoice generation failed, proceeding with subscription:", invoiceError);
        }

        // Initiate M-Pesa payment
        const invoiceId = invoiceData?.invoice?.id;
        if (invoiceId) {
          let mpesaData: { CheckoutRequestID?: string } | null = null;
          try {
            mpesaData = await initiateMpesaPayment(
              { invoiceId, phoneNumber: phone, amount: Math.ceil(amount) },
              `${Date.now()}-${Math.random().toString(36).substring(7)}`
            );
          } catch (_mpesaError) {
            // Handle mpesa error below
          }

          if (!mpesaData?.CheckoutRequestID) {
            // If M-Pesa fails, still subscribe (payment can be completed later)
            toast({
              title: "Subscription Created",
              description: "Subscription created but payment initiation failed. You can complete payment later.",
            });
            onNext();
            return;
          }

          toast({
            title: "M-Pesa Payment Initiated",
            description: "Please check your phone and complete the payment",
          });
          // Wait a moment then proceed
          setTimeout(() => {
            onNext();
          }, 2000);
          return;
        }

        // If no invoice ID, just subscribe
        toast({
          title: "Subscription Created",
          description: "Payment will be processed later",
        });
        onNext();
      } else if (paymentMethod === "bank") {
        if (!bankDetails.accountName || !bankDetails.accountNumber || !bankDetails.bank) {
          toast({
            title: "Invalid bank details",
            description: "Please fill in all bank transfer details",
            variant: "destructive",
          });
          setIsProcessing(false);
          return;
        }

        // Subscribe to plan first
        await subscribeToPlan(profile.tenant_id, planId, false);

        // Generate idempotency key
        const idempotencyKey = `bank-${Date.now()}-${Math.random().toString(36).substring(7)}`;

        // Process bank transfer request via Edge Function
        let transferData: { success?: boolean; transferRequest?: { reference_number: string } } | null = null;
        let transferError: Error | null = null;
        try {
          transferData = await processBankTransfer(
            {
              subscriptionId: planId,
              amount,
              currency: "KES",
              userBankName: bankDetails.bank,
              userAccountName: bankDetails.accountName,
              userAccountNumber: bankDetails.accountNumber,
            },
            idempotencyKey
          );
        } catch (err) {
          transferError = err instanceof Error ? err : new Error(String(err));
        }

        if (transferError || !transferData?.success) {
          toast({
            title: "Request Failed",
            description: transferError?.message || "Failed to process bank transfer request. Please try again.",
            variant: "destructive",
          });
          setIsProcessing(false);
          return;
        }

        toast({
          title: "Bank Transfer Instructions Sent",
          description: `Payment instructions sent to your email. Reference: ${transferData.transferRequest.reference_number}`,
        });
        onNext();
      } else {
        // Card payment - Stripe
        // Subscribe to plan first
        await subscribeToPlan(profile.tenant_id, planId, false);

        // Generate invoice
        let invoiceData: { invoice?: { id: string } } | null = null;
        let invoiceError: Error | null = null;
        try {
          invoiceData = await generateSubscriptionInvoice({
            planInstanceId: planId,
            billingPeriodStart: new Date().toISOString(),
            billingPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          });
        } catch (err) {
          invoiceError = err instanceof Error ? err : new Error(String(err));
        }

        if (invoiceError || !invoiceData?.invoice?.id) {
          toast({
            title: "Subscription Created",
            description: "Payment processing unavailable. Please complete payment later.",
          });
          onNext();
          return;
        }

        // Create Stripe payment intent
        let stripeData: { client_secret?: string } | null = null;
        let stripeError: Error | null = null;
        try {
          stripeData = await createStripePaymentIntent({
            amount: Math.ceil(amount * 100), // Convert to cents
            currency: "kes",
            invoice_id: invoiceData.invoice.id,
          });
        } catch (err) {
          stripeError = err instanceof Error ? err : new Error(String(err));
        }

        if (stripeError || !stripeData?.client_secret) {
          toast({
            title: "Payment Gateway Not Configured",
            description: "Stripe is not configured. Subscription created but payment must be completed later.",
          });
          onNext();
          return;
        }

        // In a real implementation, you would redirect to Stripe Checkout or use Stripe Elements
        // For now, we'll show a message and proceed
        toast({
          title: "Payment Processing",
          description: "Please complete payment using the provided link or complete it later.",
        });
        onNext();
      }
    } catch (error) {
      toast({
        title: "Payment Failed",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
      setIsProcessing(false);
    }
  };

  const amount = planDetails?.pricing?.base_monthly || planDetails?.pricing?.monthly || 0;

  // Initialize Stripe when card payment is selected
  const initializeStripe = useCallback(async () => {
    setStripeInitializing(true);
    setStripeError(null);

    try {
      const currentProfile = await getCurrentProfile();
      if (!currentProfile?.tenant_id) {
        throw new Error("User profile not found");
      }

      // CRITICAL: Use PLATFORM Stripe settings for subscriptions (schools pay platform admin)
      // NOT tenant stripe_settings (which are for students paying schools)
      const platformSettings = await getPlatformStripeSettings();

      if (!platformSettings || !platformSettings.enabled) {
        throw new Error(
          "Card payments are not currently available. Please contact support or choose bank transfer."
        );
      }

      const settings = platformSettings;

      // Subscribe to plan first
      await subscribeToPlan(currentProfile.tenant_id, planId, false);

      // Generate invoice
      const invoiceData = await generateSubscriptionInvoice({
        planInstanceId: planId,
        billingPeriodStart: new Date().toISOString(),
        billingPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      });

      if (!invoiceData?.invoice?.id) {
        throw new Error("Failed to generate invoice");
      }

      // Create payment intent using platform Stripe (schools → platform admin)
      const paymentIntentData = await createStripePaymentIntent({
        invoiceId: invoiceData.invoice.id,
        amount: Math.ceil(amount * 100), // Convert to cents
        currency: "kes",
        description: `${planDetails?.name} subscription`,
      });

      if (!paymentIntentData?.clientSecret) {
        throw new Error("Failed to create payment intent");
      }

      setStripeClientSecret(paymentIntentData.clientSecret);
      setStripePublishableKey(settings.publishable_key);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to initialize payment";
      setStripeError(errorMessage);
      toast({
        title: "Payment Initialization Failed",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setStripeInitializing(false);
    }
   
  }, [amount, planDetails?.name, planId, toast]);

  useEffect(() => {
    if (paymentMethod === "card" && planDetails) {
      initializeStripe();
    }
  }, [paymentMethod, planDetails, initializeStripe]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ textAlign: 'center' }}>
        <Box component="h2" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Complete Payment</Box>
        <Box component="p" sx={{ color: 'text.secondary', mt: 1 }}>
          Choose your payment method to activate {planDetails?.name || "your plan"}
        </Box>
      </Box>

      <Card>
        <CardHeader>
          <CardTitle>Payment Details</CardTitle>
          <CardDescription>
            Amount: {amount.toLocaleString()} KES/month
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <RadioGroup value={paymentMethod} onValueChange={(value) => setPaymentMethod(value as "card" | "mpesa" | "bank")}>
            <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
              <RadioGroupItem value="card" id="card" />
              <Label htmlFor="card" sx={{ display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer' }}>
                <CreditCardIcon sx={{ height: 16, width: 16 }} />
                Credit/Debit Card
              </Label>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
              <RadioGroupItem value="mpesa" id="mpesa" />
              <Label htmlFor="mpesa" sx={{ display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer' }}>
                <SmartphoneIcon sx={{ height: 16, width: 16 }} />
                M-Pesa
              </Label>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
              <RadioGroupItem value="bank" id="bank" />
              <Label htmlFor="bank" sx={{ display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer' }}>
                <CreditCardIcon sx={{ height: 16, width: 16 }} />
                Bank Transfer
              </Label>
            </Box>
          </RadioGroup>

          {paymentMethod === "card" && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper' }}>
              {stripeClientSecret && stripePublishableKey ? (
                <StripeProvider clientSecret={stripeClientSecret} publishableKey={stripePublishableKey}>
                  <StripeCardForm
                    amount={amount}
                    onSuccess={() => {
                      toast({
                        title: "Payment Successful",
                        description: "Your subscription has been activated!",
                      });
                      setTimeout(() => onNext(), 1500);
                    }}
                    onError={(error) => {
                      toast({
                        title: "Payment Failed",
                        description: error,
                        variant: "destructive",
                      });
                    }}
                  />
                </StripeProvider>
              ) : stripeInitializing ? (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', p: 4 }}>
                  <CircularProgress sx={{ height: 24, width: 24, animation: 'spin 1s linear infinite', mr: 1 }} />
                  <Box component="span" sx={{ color: 'text.secondary' }}>Initializing payment...</Box>
                </Box>
              ) : (
                <Alert variant="destructive">
                  <ErrorIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription>
                    {stripeError || "Card payment is not available. Please choose another payment method or try again later."}
                  </AlertDescription>
                </Alert>
              )}
            </Box>
          )}

          {paymentMethod === "mpesa" && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'action.hover' }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                M-Pesa payment will be available once credentials are configured
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="phone">M-Pesa phone number</Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="254712345678"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                />
              </Box>
            </Box>
          )}

          {paymentMethod === "bank" && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: 2, bgcolor: 'action.hover' }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2 }}>
                Complete bank transfer details below. Payment will be verified manually.
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="bank-name">Bank Name</Label>
                <Input
                  id="bank-name"
                  placeholder="e.g., KCB Bank Kenya"
                  value={bankDetails.bank}
                  onChange={(e) => setBankDetails({ ...bankDetails, bank: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="account-name">Account Name</Label>
                <Input
                  id="account-name"
                  placeholder="Your school name or organization"
                  value={bankDetails.accountName}
                  onChange={(e) => setBankDetails({ ...bankDetails, accountName: e.target.value })}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="account-number">Account Number</Label>
                <Input
                  id="account-number"
                  placeholder="Your bank account number"
                  value={bankDetails.accountNumber}
                  onChange={(e) => setBankDetails({ ...bankDetails, accountNumber: e.target.value })}
                />
              </Box>
              {/* TODO: dark:bg-blue-950 / dark:text-blue-100 require dark mode CSS — use theme.palette.mode check or MUI dark theme */}
              <Box sx={{ p: 1.5, bgcolor: 'info.light', borderRadius: 1, border: 1, borderColor: 'info.light' }}>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'info.dark' }}>
                  <strong>Note:</strong> After submitting, you'll receive bank details to complete the transfer. Your account will be activated once payment is verified.
                </Box>
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 3 }}>
        <Button variant="outline" onClick={onBack} disabled={isProcessing}>
          Back
        </Button>
        <Button onClick={handlePayment} disabled={isProcessing}>
          {isProcessing ? (
            <>
              <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />
              Processing...
            </>
          ) : (
            `Pay ${amount.toLocaleString()} KES`
          )}
        </Button>
      </Box>
    </Box>
  );
}
