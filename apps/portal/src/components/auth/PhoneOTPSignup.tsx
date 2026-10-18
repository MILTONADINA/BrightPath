import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import MailIcon from "@mui/icons-material/Mail";
import PhoneIcon from "@mui/icons-material/Phone";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/useToast";
import { otpService } from "@/lib/auth/otpService";
import { signUpWithPhone } from "@/lib/services/authService";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Box } from "@mui/material";

const phoneSchema = z.object({
  phone: z.string().min(10, "Phone number must be at least 10 digits"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  fullName: z.string().min(2, "Name must be at least 2 characters"),
});

type PhoneFormData = z.infer<typeof phoneSchema>;

export function PhoneOTPSignup() {
  const [step, setStep] = useState<"phone" | "otp" | "complete">("phone");
  const [verificationId, setVerificationId] = useState<string | null>(null);
  const [phoneNumber, setPhoneNumber] = useState<string>("");
  const [otpCode, setOtpCode] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const form = useForm<PhoneFormData>({
    resolver: zodResolver(phoneSchema),
    defaultValues: {
      phone: "",
      email: "",
      fullName: "",
    },
  });

  const onSubmitPhone = async (data: PhoneFormData) => {
    setIsLoading(true);
    try {
      const result = await otpService.sendOTP(data.phone);

      if (result.success && result.verificationId) {
        setVerificationId(result.verificationId);
        setPhoneNumber(data.phone);
        setStep("otp");
        toast({
          title: "OTP Sent",
          description: `Verification code sent to ${data.phone}`,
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

  const onVerifyOTP = async () => {
    if (!verificationId || otpCode.length !== 6) return;

    setIsLoading(true);
    try {
      const result = await otpService.verifyOTP(verificationId, otpCode);

      if (result.success) {
        // Create account using authService
        const email = form.getValues("email");
        // Cryptographically strong placeholder credential — the phone-signup
        // user never sets this, so it must not be derivable from PRNG state
        // (audit MED crypto-secrets: replaced non-CSPRNG Math.random()).
        const password = crypto.randomUUID();

        const authData = await signUpWithPhone({
          email: email || `${phoneNumber.replace(/\D/g, "")}@temp.local`,
          password,
          fullName: form.getValues("fullName"),
          phone: phoneNumber,
          phoneVerified: true,
        });

        if (authData.user) {
          // Phone verification is recorded at sign-up (phoneVerified: true) and
          // stamped server-side by /auth/otp/verify after the real OTP
          // challenge — no separate mark-verified call (audit MED
          // auth-control-bypass).
          setStep("complete");
          toast({
            title: "Account created",
            description: "Your phone has been verified successfully",
          });

          // Redirect to onboarding
          setTimeout(() => { void navigate("/onboarding/welcome"); /* void: router navigation does not reject unhandled */ }, 1500);
        }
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

  if (step === "otp") {
    return (
      <Card sx={{ width: '100%', maxWidth: 'md', mx: 'auto' }}>
        <CardHeader>
          <CardTitle>Enter Verification Code</CardTitle>
          <CardDescription>
            We sent a 6-digit code to {phoneNumber}
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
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
          <Button
            sx={{ width: '100%' }}
            onClick={() => { void onVerifyOTP(); }}
            disabled={isLoading || otpCode.length !== 6}
          >
            {isLoading && <CircularProgress size={16} sx={{ mr: 1 }} />}
            Verify Code
          </Button>
          <Button
            variant="ghost"
            sx={{ width: '100%' }}
            onClick={() => setStep("phone")}
            disabled={isLoading}
          >
            Use different number
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (step === "complete") {
    return (
      <Card sx={{ width: '100%', maxWidth: 'md', mx: 'auto' }}>
        <CardHeader>
          <CardTitle>Phone Verified ✓</CardTitle>
          <CardDescription>Redirecting to setup...</CardDescription>
        </CardHeader>
        <CardContent>
          <Box sx={{ display: 'flex', justifyContent: 'center' }}>
            <CircularProgress size={32} sx={{ color: 'primary.main' }} />
          </Box>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ width: '100%', maxWidth: 'md', mx: 'auto' }}>
      <CardHeader>
        <CardTitle>Create Account</CardTitle>
        <CardDescription>Sign up with your phone number</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <Box component="form" onSubmit={(e) => { void form.handleSubmit(onSubmitPhone)(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <FormField
              control={form.control}
              name="fullName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Full Name</FormLabel>
                  <FormControl>
                    <Input placeholder="John Doe" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Phone Number *</FormLabel>
                  <FormControl>
                    <Box sx={{ position: 'relative' }}>
                      <PhoneIcon sx={{ position: 'absolute', left: 12, top: 12, height: 16, width: 16, color: 'text.secondary' }} />
                      <Input
                        placeholder="+254712345678"
                        sx={{ pl: 5 }}
                        {...field}
                      />
                    </Box>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email (Optional)</FormLabel>
                  <FormControl>
                    <Box sx={{ position: 'relative' }}>
                      <MailIcon sx={{ position: 'absolute', left: 12, top: 12, height: 16, width: 16, color: 'text.secondary' }} />
                      <Input
                        type="email"
                        placeholder="john@example.com"
                        sx={{ pl: 5 }}
                        {...field}
                      />
                    </Box>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" sx={{ width: '100%' }} disabled={isLoading}>
              {isLoading && <CircularProgress size={16} sx={{ mr: 1 }} />}
              Send Verification Code
            </Button>
            <Box sx={{ textAlign: 'center', fontSize: '0.875rem', color: 'text.secondary' }}>
              Already have an account?{" "}
              <Button
                variant="link"
                sx={{ p: 0, height: 'auto' }}
                onClick={() => { void navigate("/auth"); /* void: router navigation does not reject unhandled */ }}
              >
                Continue with email
              </Button>
            </Box>
          </Box>
        </Form>
      </CardContent>
    </Card>
  );
}
