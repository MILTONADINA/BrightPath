import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/useToast";
import { Box } from "@mui/material";
import {
  getCurrentParentUser,
  createOtpCode,
  verifyOtpCode,
  createParentVerification,
} from "@/lib/api/parent-verification";

interface VerifyParentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVerified: () => void;
  studentId: string;
}

export function VerifyParentDialog({ open, onOpenChange, onVerified, studentId }: VerifyParentDialogProps) {
  const [method, setMethod] = useState<'phone' | 'email'>('phone');
  const [contact, setContact] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'request' | 'verify'>('request');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const requestOTP = async () => {
    if (!contact) {
      toast({
        title: "Contact Required",
        description: "Please enter your phone or email",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const user = await getCurrentParentUser();
      if (!user) throw new Error("Not authenticated");

      await createParentVerification(user.id, studentId, method);
      await createOtpCode(user.id, studentId, method);

      toast({
        title: "OTP Sent",
        description: `Check your ${method} for the verification code`,
      });
      setStep('verify');
    } catch (error) {
      toast({
        title: "Failed to Send OTP",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const verifyOTP = async () => {
    if (!otp || otp.length !== 6) {
      toast({
        title: "Invalid OTP",
        description: "Please enter the 6-digit code",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const user = await getCurrentParentUser();
      if (!user) throw new Error("Not authenticated");

      await verifyOtpCode(user.id, studentId, otp);

      toast({
        title: "Verification Successful",
        description: "You can now access your student's information",
      });
      onVerified();
      onOpenChange(false);
    } catch (error) {
      toast({
        title: "Verification Failed",
        description: error instanceof Error ? error.message : "Unknown error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Parent Verification Required</DialogTitle>
          <DialogDescription>
            For security, please verify your identity to access student information
          </DialogDescription>
        </DialogHeader>

        {step === 'request' ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant={method === 'phone' ? 'default' : 'outline'}
                onClick={() => setMethod('phone')}
                sx={{ flex: 1 }}
              >
                Phone
              </Button>
              <Button
                variant={method === 'email' ? 'default' : 'outline'}
                onClick={() => setMethod('email')}
                sx={{ flex: 1 }}
              >
                Email
              </Button>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>{method === 'phone' ? 'Phone Number' : 'Email Address'}</Label>
              <Input
                type={method === 'phone' ? 'tel' : 'email'}
                placeholder={method === 'phone' ? '+254712345678' : 'parent@example.com'}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
              />
            </Box>

            <Button onClick={() => { void requestOTP(); /* requestOTP catches its own errors */ }} disabled={loading} sx={{ width: '100%' }}>
              {loading && <CircularProgress size={16} sx={{ mr: 1 }} />}
              Send Verification Code
            </Button>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Enter 6-Digit Code</Label>
              <Input
                type="text"
                placeholder="000000"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              />
            </Box>

            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button variant="outline" onClick={() => setStep('request')} sx={{ flex: 1 }}>
                Back
              </Button>
              <Button onClick={() => { void verifyOTP(); /* verifyOTP catches its own errors */ }} disabled={loading} sx={{ flex: 1 }}>
                {loading && <CircularProgress size={16} sx={{ mr: 1 }} />}
                Verify
              </Button>
            </Box>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}
