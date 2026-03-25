/**
 * Step-Up Verification Component
 * Requires phone verification for sensitive actions
 */

import { useState, useEffect, useCallback } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import SecurityIcon from "@mui/icons-material/Security";
import { useAuth } from "@/contexts/AuthContext";
import { otpService } from "@/lib/auth/otpService";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/useToast";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Box } from "@mui/material";

interface StepUpVerificationProps {
  action: string;
  onVerified: () => void;
  onCancel: () => void;
  open: boolean;
}

export function StepUpVerification({
  action,
  onVerified,
  onCancel,
  open,
}: StepUpVerificationProps) {
  const { user, profile } = useAuth();
  const [step, setStep] = useState<"check" | "send" | "verify">("check");
  const [verificationId, setVerificationId] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const checkVerificationStatus = useCallback(async () => {
    if (!user) return;

    setIsLoading(true);
    try {
      const isVerified = await otpService.isPhoneVerified(user.id);

      if (isVerified) {
        // Already verified, proceed immediately
        onVerified();
      } else {
        // Need verification
        setStep("send");
      }
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error checking verification:", error);
      setStep("send");
    } finally {
      setIsLoading(false);
    }
  }, [user, onVerified]);

  useEffect(() => {
    if (open && user) {
      checkVerificationStatus();
    }
  }, [open, user, checkVerificationStatus]);

  const handleSendOTP = async () => {
    if (!profile?.phone) {
      toast({
        title: "Phone number required",
        description: "Please add a phone number to your profile first.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const result = await otpService.sendOTP(profile.phone);

      if (result.success && result.verificationId) {
        setVerificationId(result.verificationId);
        setStep("verify");
        toast({
          title: "OTP Sent",
          description: `Verification code sent to ${profile.phone}`,
        });
      } else {
        throw new Error(result.error || "Failed to send OTP");
      }
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error sending OTP:", error);
      toast({
        title: "Error",
        description: "Failed to send verification code. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (!verificationId || !user || otpCode.length !== 6) return;

    setIsLoading(true);
    try {
      const result = await otpService.verifyOTP(verificationId, otpCode);

      if (result.success) {
        // Mark phone as verified
        if (profile?.phone) {
          await otpService.markPhoneVerified(user.id, profile.phone);
        }

        toast({
          title: "Verified",
          description: "Phone number verified successfully",
        });
        onVerified();
      } else {
        throw new Error(result.error || "Invalid code");
      }
    } catch (error) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.error("Error verifying OTP:", error);
      toast({
        title: "Verification failed",
        description: error instanceof Error ? error.message : "Invalid code. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1 }}>
            <SecurityIcon sx={{ height: 20, width: 20, color: 'primary.main' }} />
            <DialogTitle>Verify Your Identity</DialogTitle>
          </Box>
          <DialogDescription>
            This action requires phone verification for security
          </DialogDescription>
        </DialogHeader>

        {step === "check" && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
            <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} />
          </Box>
        )}

        {step === "send" && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              You're about to: <strong>{action}</strong>
            </Box>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              We'll send a verification code to your phone number for security.
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'row', gap: 1 }}>
              <Button onClick={handleSendOTP} disabled={isLoading}>
                {isLoading && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
                Send Verification Code
              </Button>
              <Button variant="outline" onClick={onCancel} disabled={isLoading}>
                Cancel
              </Button>
            </Box>
          </Box>
        )}

        {step === "verify" && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Enter the 6-digit code sent to {profile?.phone}
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'center' }}>
              <InputOTP maxLength={6} value={otpCode} onChange={setOtpCode}>
                <InputOTPGroup>
                  <InputOTPSlot index={0} />
                  <InputOTPSlot index={1} />
                  <InputOTPSlot index={2} />
                  <InputOTPSlot index={3} />
                  <InputOTPSlot index={4} />
                  <InputOTPSlot index={5} />
                </InputOTPGroup>
              </InputOTP>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'row', gap: 1 }}>
              <Button
                onClick={handleVerifyOTP}
                disabled={isLoading || otpCode.length !== 6}
              >
                {isLoading && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
                Verify
              </Button>
              <Button variant="outline" onClick={onCancel} disabled={isLoading}>
                Cancel
              </Button>
            </Box>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}
