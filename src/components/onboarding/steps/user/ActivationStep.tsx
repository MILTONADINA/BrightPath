import { useState } from "react";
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
    <Card className="max-w-md mx-auto">
      <CardHeader>
        <CardTitle>Verify Your Account</CardTitle>
        <CardDescription>
          Enter your email or phone number to receive a verification code
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="identifier">Email or Phone Number *</Label>
            <Input
              id="identifier"
              {...register("identifier")}
              placeholder="you@example.com or +254700000000"
              disabled={otpSent}
              aria-invalid={!!errors.identifier}
            />
            {errors.identifier && (
              <p className="text-sm text-destructive">{errors.identifier.message}</p>
            )}
            {identifier && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                {isEmail && (
                  <>
                    <MailIcon className="h-4 w-4" />
                    <span>Will send via email</span>
                  </>
                )}
                {isPhone && (
                  <>
                    <PhoneIcon className="h-4 w-4" />
                    <span>Will send via SMS</span>
                  </>
                )}
              </div>
            )}
          </div>

          {!otpSent && (
            <Button
              type="button"
              onClick={sendOTP}
              disabled={isSendingOTP || !identifier}
              className="w-full"
            >
              {isSendingOTP && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
              Send Verification Code
            </Button>
          )}

          {otpSent && (
            <>
              <Alert>
                <CheckCircleIcon className="h-4 w-4" />
                <AlertDescription>
                  Verification code sent to {identifier}. Enter the 6-digit code below.
                </AlertDescription>
              </Alert>

              <div className="space-y-2">
                <Label htmlFor="otp">Verification Code *</Label>
                <div className="flex justify-center">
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
                </div>
                {errors.otp && (
                  <p className="text-sm text-destructive text-center">{errors.otp.message}</p>
                )}
              </div>

              <div className="space-y-2">
                <Button type="submit" disabled={isVerifying || otp.length !== 6} className="w-full">
                  {isVerifying && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                  Verify & Continue
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={sendOTP}
                  disabled={isSendingOTP}
                  className="w-full"
                >
                  Resend Code
                </Button>
              </div>
            </>
          )}

          <p className="text-xs text-center text-muted-foreground">
            A verification code will be sent to your email
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
