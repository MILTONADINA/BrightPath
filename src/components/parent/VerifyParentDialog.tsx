import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

interface VerifyParentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVerified: () => void;
}

export function VerifyParentDialog({
  open,
  onOpenChange,
  onVerified,
}: VerifyParentDialogProps) {
  const [step, setStep] = useState<"method" | "otp">("method");
  const [method, setMethod] = useState<"email" | "phone">("email");
  const [contact, setContact] = useState("");
  const [otp, setOtp] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [verificationId, setVerificationId] = useState<string | null>(null);

  const handleSendOTP = async () => {
    if (!contact) {
      toast.error("Please enter your contact information");
      return;
    }

    setIsLoading(true);
    try {
      // Generate and send OTP
      const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
      
      const { data, error } = await supabase
        .from("otp_codes")
        .insert({
          parent_id: (await supabase.auth.getUser()).data.user?.id,
          code: otpCode,
          verification_method: method,
          expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        })
        .select()
        .single();

      if (error) throw error;

      setVerificationId(data.id);

      // Send OTP via selected method
      if (method === "email") {
        await supabase.functions.invoke("send-email", {
          body: {
            to: contact,
            subject: "Parent Verification Code",
            body: `Your verification code is: ${otpCode}. Valid for 10 minutes.`,
          },
        });
      } else {
        await supabase.functions.invoke("send-sms", {
          body: {
            to: contact,
            message: `Your verification code is: ${otpCode}. Valid for 10 minutes.`,
          },
        });
      }

      toast.success("Verification code sent");
      setStep("otp");
    } catch (error: any) {
      toast.error(`Failed to send code: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (!otp || !verificationId) {
      toast.error("Please enter the verification code");
      return;
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("otp_codes")
        .select()
        .eq("id", verificationId)
        .eq("code", otp)
        .eq("used", false)
        .single();

      if (error || !data) {
        throw new Error("Invalid verification code");
      }

      // Check if expired
      if (new Date(data.expires_at) < new Date()) {
        throw new Error("Verification code has expired");
      }

      // Mark as used
      await supabase
        .from("otp_codes")
        .update({ used: true })
        .eq("id", verificationId);

      toast.success("Verification successful");
      onVerified();
      onOpenChange(false);
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Verify Parent Identity</DialogTitle>
          <DialogDescription>
            Complete verification to access your child's information
          </DialogDescription>
        </DialogHeader>

        {step === "method" ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Verification Method</Label>
              <div className="flex gap-2">
                <Button
                  variant={method === "email" ? "default" : "outline"}
                  onClick={() => setMethod("email")}
                  className="flex-1"
                >
                  Email
                </Button>
                <Button
                  variant={method === "phone" ? "default" : "outline"}
                  onClick={() => setMethod("phone")}
                  className="flex-1"
                >
                  Phone
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="contact">
                {method === "email" ? "Email Address" : "Phone Number"}
              </Label>
              <Input
                id="contact"
                type={method === "email" ? "email" : "tel"}
                placeholder={
                  method === "email"
                    ? "parent@example.com"
                    : "+254 700 000 000"
                }
                value={contact}
                onChange={(e) => setContact(e.target.value)}
              />
            </div>

            <Button
              onClick={handleSendOTP}
              disabled={isLoading || !contact}
              className="w-full"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending...
                </>
              ) : (
                "Send Verification Code"
              )}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="otp">Verification Code</Label>
              <Input
                id="otp"
                placeholder="Enter 6-digit code"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                maxLength={6}
              />
              <p className="text-xs text-muted-foreground">
                Code sent to {contact}
              </p>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setStep("method")}
                className="flex-1"
              >
                Back
              </Button>
              <Button
                onClick={handleVerifyOTP}
                disabled={isLoading || otp.length !== 6}
                className="flex-1"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  "Verify"
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
