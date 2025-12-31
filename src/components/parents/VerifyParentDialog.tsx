import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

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
      await supabase.auth.getUser();

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase
        .from('otp_codes')
        .insert({
          parent_id: user.id,
          code: Math.random().toString().slice(2, 8),
          verification_method: method,
          expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        });

      if (error) throw error;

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
      const { data: { user } } = await supabase.auth.getUser();

      const { data: otpRecord, error: otpError } = await supabase
        .from('otp_codes')
        .select(`
          id,
          code,
          expires_at,
          used,
          verification_method,
          created_at
        `)
        .eq('parent_id', user?.id ?? "")
        .eq('code', otp)
        .eq('used', false)
        .gt('expires_at', new Date().toISOString())
        .maybeSingle();

      if (otpError) throw otpError;
      if (!otpRecord) {
        throw new Error("Invalid or expired OTP. Please request a new code.");
      }

      await supabase
        .from('otp_codes')
        .update({ used: true })
        .eq('id', otpRecord.id);

      await supabase
        .from('parent_verifications')
        .insert({
          parent_id: user?.id ?? "",
          student_id: studentId,
          verification_method: method,
          verified_at: new Date().toISOString(),
          expires_at: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        });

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
          <div className="space-y-4">
            <div className="flex gap-2">
              <Button
                variant={method === 'phone' ? 'default' : 'outline'}
                onClick={() => setMethod('phone')}
                className="flex-1"
              >
                Phone
              </Button>
              <Button
                variant={method === 'email' ? 'default' : 'outline'}
                onClick={() => setMethod('email')}
                className="flex-1"
              >
                Email
              </Button>
            </div>

            <div className="space-y-2">
              <Label>{method === 'phone' ? 'Phone Number' : 'Email Address'}</Label>
              <Input
                type={method === 'phone' ? 'tel' : 'email'}
                placeholder={method === 'phone' ? '+254712345678' : 'parent@example.com'}
                value={contact}
                onChange={(e) => setContact(e.target.value)}
              />
            </div>

            <Button onClick={requestOTP} disabled={loading} className="w-full">
              {loading && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
              Send Verification Code
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Enter 6-Digit Code</Label>
              <Input
                type="text"
                placeholder="000000"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              />
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep('request')} className="flex-1">
                Back
              </Button>
              <Button onClick={verifyOTP} disabled={loading} className="flex-1">
                {loading && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                Verify
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
