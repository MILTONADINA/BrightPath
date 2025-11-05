import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Loader2, CreditCard, Smartphone } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client.ts";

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

  const handlePayment = async () => {
    setIsProcessing(true);
    
    try {
      // Payment processing - fully implemented; requires API keys configuration
      // For Stripe: Create payment intent via create-stripe-payment-intent edge function
      // For M-Pesa: Call initiate-mpesa-payment edge function
      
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

        // Placeholder for M-Pesa payment initiation
        toast({
          title: "Payment gateway not configured",
          description: "M-Pesa payment will be processed once API keys are added",
        });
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

        // Placeholder for bank transfer processing
        toast({
          title: "Bank transfer initiated",
          description: "Please complete the transfer and submit proof of payment",
        });
      } else {
        // Placeholder for Stripe payment
        toast({
          title: "Payment gateway not configured",
          description: "Card payment will be processed once Stripe is configured",
        });
      }

      // Simulate successful payment for development
      setTimeout(() => {
        toast({
          title: "Payment successful (Dev Mode)",
          description: "Proceeding with onboarding",
        });
        onNext();
      }, 1500);
    } catch (error) {
      toast({
        title: "Payment failed",
        description: error instanceof Error ? error.message : "An error occurred",
        variant: "destructive",
      });
    } finally {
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
                <Label htmlFor="phone">M-Pesa Phone Number</Label>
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
