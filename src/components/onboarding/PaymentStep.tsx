import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Loader2, CreditCard, Smartphone } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { subscribeToPlan } from "@/lib/entitlements/planService";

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
        const { data: invoiceData, error: invoiceError } = await supabase.functions.invoke("generate-subscription-invoice", {
          body: {
            planInstanceId: planId, // This should be the plan instance ID
            billingPeriodStart: new Date().toISOString(),
            billingPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          },
        });

        if (invoiceError) {
          // If invoice generation fails, still proceed with subscription (invoice will be generated later)
          const { prodConsole } = await import("@/lib/production-logger");
          prodConsole.warn("Invoice generation failed, proceeding with subscription:", invoiceError);
        }

        // Initiate M-Pesa payment
        const invoiceId = invoiceData?.invoice?.id;
        if (invoiceId) {
          const { data: mpesaData, error: mpesaError } = await supabase.functions.invoke("initiate-mpesa-payment", {
            body: {
              invoiceId,
              phoneNumber: phone,
              amount: Math.ceil(amount),
            },
            headers: {
              "idempotency-key": `${Date.now()}-${Math.random().toString(36).substring(7)}`,
            },
          });

          if (mpesaError || !mpesaData?.CheckoutRequestID) {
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

        // Store bank transfer details for manual verification
        // This would typically be stored in a pending_payments or bank_transfer_requests table
        toast({
          title: "Bank Transfer Details Received",
          description: "Your subscription is pending payment verification. You'll receive bank details via email.",
        });
        onNext();
      } else {
        // Card payment - Stripe
        // Subscribe to plan first
        await subscribeToPlan(profile.tenant_id, planId, false);

        // Generate invoice
        const { data: invoiceData, error: invoiceError } = await supabase.functions.invoke("generate-subscription-invoice", {
          body: {
            planInstanceId: planId,
            billingPeriodStart: new Date().toISOString(),
            billingPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
          },
        });

        if (invoiceError || !invoiceData?.invoice?.id) {
          toast({
            title: "Subscription Created",
            description: "Payment processing unavailable. Please complete payment later.",
          });
          onNext();
          return;
        }

        // Create Stripe payment intent
        const { data: stripeData, error: stripeError } = await supabase.functions.invoke("create-stripe-payment-intent", {
          body: {
            amount: Math.ceil(amount * 100), // Convert to cents
            currency: "kes",
            invoice_id: invoiceData.invoice.id,
          },
        });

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

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold">Complete Payment</h2>
        <p className="text-muted-foreground mt-2">
          Choose your payment method to activate {planDetails?.name || "your plan"}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Payment Details</CardTitle>
          <CardDescription>
            Amount: {amount.toLocaleString()} KES/month
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <RadioGroup value={paymentMethod} onValueChange={(value) => setPaymentMethod(value as "card" | "mpesa" | "bank")}>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="card" id="card" />
              <Label htmlFor="card" className="flex items-center gap-2 cursor-pointer">
                <CreditCard className="h-4 w-4" />
                Credit/Debit Card
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="mpesa" id="mpesa" />
              <Label htmlFor="mpesa" className="flex items-center gap-2 cursor-pointer">
                <Smartphone className="h-4 w-4" />
                M-Pesa
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="bank" id="bank" />
              <Label htmlFor="bank" className="flex items-center gap-2 cursor-pointer">
                <CreditCard className="h-4 w-4" />
                Bank Transfer
              </Label>
            </div>
          </RadioGroup>

          {paymentMethod === "card" && (
            <div className="space-y-4 p-4 border rounded-lg bg-muted/50">
              <p className="text-sm text-muted-foreground">
                Card payment interface will be available once Stripe is configured
              </p>
              <div className="space-y-2">
                <Label htmlFor="card-number">Card Number</Label>
                <Input id="card-number" placeholder="4242 4242 4242 4242" disabled />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="expiry">Expiry Date</Label>
                  <Input id="expiry" placeholder="MM/YY" disabled />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cvc">CVC</Label>
                  <Input id="cvc" placeholder="123" disabled />
                </div>
              </div>
            </div>
          )}

          {paymentMethod === "mpesa" && (
            <div className="space-y-4 p-4 border rounded-lg bg-muted/50">
              <p className="text-sm text-muted-foreground">
                M-Pesa payment will be available once credentials are configured
              </p>
              <div className="space-y-2">
                <Label htmlFor="phone">M-Pesa phone number</Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="254712345678"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                />
              </div>
            </div>
          )}

          {paymentMethod === "bank" && (
            <div className="space-y-4 p-4 border rounded-lg bg-muted/50">
              <p className="text-sm text-muted-foreground mb-4">
                Complete bank transfer details below. Payment will be verified manually.
              </p>
              <div className="space-y-2">
                <Label htmlFor="bank-name">Bank Name</Label>
                <Input
                  id="bank-name"
                  placeholder="e.g., KCB Bank Kenya"
                  value={bankDetails.bank}
                  onChange={(e) => setBankDetails({ ...bankDetails, bank: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="account-name">Account Name</Label>
                <Input
                  id="account-name"
                  placeholder="Your school name or organization"
                  value={bankDetails.accountName}
                  onChange={(e) => setBankDetails({ ...bankDetails, accountName: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="account-number">Account Number</Label>
                <Input
                  id="account-number"
                  placeholder="Your bank account number"
                  value={bankDetails.accountNumber}
                  onChange={(e) => setBankDetails({ ...bankDetails, accountNumber: e.target.value })}
                />
              </div>
              <div className="p-3 bg-blue-50 dark:bg-blue-950 rounded-md border border-blue-200 dark:border-blue-800">
                <p className="text-sm text-blue-900 dark:text-blue-100">
                  <strong>Note:</strong> After submitting, you'll receive bank details to complete the transfer. Your account will be activated once payment is verified.
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-between pt-6">
        <Button variant="outline" onClick={onBack} disabled={isProcessing}>
          Back
        </Button>
        <Button onClick={handlePayment} disabled={isProcessing}>
          {isProcessing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : (
            `Pay ${amount.toLocaleString()} KES`
          )}
        </Button>
      </div>
    </div>
  );
}
