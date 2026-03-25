import { useState } from "react";
import Box from "@mui/material/Box";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import MailIcon from "@mui/icons-material/Mail";
import PhoneIcon from "@mui/icons-material/Phone";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { Analytics } from "@/lib/analytics";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { OnboardingStepProps } from "@/types/onboarding";

const activationSchema = z.object({
  identifier: z.string().min(1, "Email or phone is required"),
  otp: z.string().length(6, "OTP must be 6 digits"),
});

type ActivationForm = z.infer<typeof activationSchema>;

export function ActivationStep({ onNext, correlationId }: OnboardingStepProps) {
  const [isSendingOTP, setIsSendingOTP] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [verificationId, setVerificationId] = useState<string | null>(null);
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ActivationForm>({
    resolver: zodResolver(activationSchema),
    defaultValues: {
      otp: "",
    },
  });

  const identifier = watch("identifier");
  const otp = watch("otp");

  const isEmail = identifier?.includes("@");
  const isPhone = /^\+?[1-9]\d{1,14}$/.test(identifier?.replace(/\s/g, "") || "");

  const sendOTP = async () => {
    if (!identifier) {
      toast({
        title: "Error",
        description: "Please enter your email or phone number",
        variant: "destructive",
      });
      return;
    }

    setIsSendingOTP(true);
    try {
      if (isEmail) {
        const { data } = await backendApi.post<{ success: boolean; verificationId?: string; error?: string }>(
          '/onboarding/otp/send',
          { identifier }
        );
        
        if (!data.success) throw new Error(data.error || 'Failed to send OTP');
        
        setVerificationId(data.verificationId || null);
        setOtpSent(true);
        toast({
          title: "OTP Sent",
          description: `Verification code sent to ${identifier}`,
        });
      } else if (isPhone) {
        toast({
          title: "Not Available",
          description: "Phone verification requires API configuration. Please use email for now.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: "Please enter a valid email address",
          variant: "destructive",
        });
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Failed to send OTP";
      // Check for response error if it exists (axios/custom style)
      const detailedMsg = (error as { response?: { data?: { error?: string } } })?.response?.data?.error || errorMsg;
      
      toast({
        title: "Error",
        description: detailedMsg,
        variant: "destructive",
      });
    } finally {
      setIsSendingOTP(false);
    }
  };

  const onSubmit = async (data: ActivationForm) => {
    if (!verificationId) {
      toast({
        title: "Error",
        description: "Please request a verification code first",
        variant: "destructive",
      });
      return;
    }

    setIsVerifying(true);
    try {
      const { data: verifyData } = await backendApi.post<{ success: boolean; error?: string }>(
        '/onboarding/otp/verify',
        { 
          verificationId,
          code: data.otp,
          identifier
        }
      );
      
      if (!verifyData.success) throw new Error(verifyData.error || 'Invalid verification code');

      await Analytics.trackOnboardingStepCompleted(
        "activation",
        Date.now(),
        0,
        correlationId
      );

      toast({
        title: "Verified",
        description: "Email verified successfully!",
      });

      onNext();
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : "Verification failed. Please try again.";
      const detailedMsg = (error as { response?: { data?: { error?: string } } })?.response?.data?.error || errorMsg;
      
      toast({
        title: "Error",
        description: detailedMsg,
        variant: "destructive",
      });
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <Card sx={{ maxWidth: 'md', mx: 'auto' }}>
      <CardHeader>
        <CardTitle>Verify Your Account</CardTitle>
        <CardDescription>
          Enter your email or phone number to receive a verification code
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="identifier">Email or Phone Number *</Label>
            <Input
              id="identifier"
              {...register("identifier")}
              placeholder="you@example.com or +254700000000"
              disabled={otpSent}
              aria-invalid={!!errors.identifier}
            />
            {errors.identifier && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.identifier.message}</Box>
            )}
            {identifier && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, fontSize: '0.875rem', color: 'text.secondary' }}>
                {isEmail && (
                  <>
                    <MailIcon sx={{ height: 16, width: 16 }} />
                    <span>Will send via email</span>
                  </>
                )}
                {isPhone && (
                  <>
                    <PhoneIcon sx={{ height: 16, width: 16 }} />
                    <span>Will send via SMS</span>
                  </>
                )}
              </Box>
            )}
          </Box>

          {!otpSent && (
            <Button
              type="button"
              onClick={sendOTP}
              disabled={isSendingOTP || !identifier}
              sx={{ width: '100%' }}
            >
              {isSendingOTP && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
              Send Verification Code
            </Button>
          )}

          {otpSent && (
            <>
              <Alert>
                <CheckCircleIcon sx={{ height: 16, width: 16 }} />
                <AlertDescription>
                  Verification code sent to {identifier}. Enter the 6-digit code below.
                </AlertDescription>
              </Alert>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Label htmlFor="otp">Verification Code *</Label>
                <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                  <InputOTP
                    maxLength={6}
                    value={otp}
                    onChange={(value) => setValue("otp", value)}
                  >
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
                {errors.otp && (
                  <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main', textAlign: 'center' }}>{errors.otp.message}</Box>
                )}
              </Box>

              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Button type="submit" disabled={isVerifying || otp.length !== 6} sx={{ width: '100%' }}>
                  {isVerifying && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
                  Verify & Continue
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={sendOTP}
                  disabled={isSendingOTP}
                  sx={{ width: '100%' }}
                >
                  Resend Code
                </Button>
              </Box>
            </>
          )}

          <Box component="p" sx={{ fontSize: '0.75rem', textAlign: 'center', color: 'text.secondary' }}>
            A verification code will be sent to your email
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}
