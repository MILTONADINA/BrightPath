/**
 * Phone OTP Signup Component
 * New signup flow: Phone (required) + Email (optional) → OTP verify
 */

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
import { useToast } from "@/hooks/use-toast";
import { otpService } from "@/lib/auth/otpService";
import { supabase } from "@/integrations/supabase/client";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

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
        // Create account
        const email = form.getValues("email");
        const password = Math.random().toString(36).slice(-12); // Generate temp password

        const { data: authData, error: signUpError } = await supabase.auth.signUp({
          email: email || `${phoneNumber.replace(/\D/g, "")}@temp.local`,
          password,
          options: {
            data: {
              full_name: form.getValues("fullName"),
              phone: phoneNumber,
              phone_verified: true,
            },
          },
        });

        if (signUpError) throw signUpError;

        if (authData.user) {
          // Mark phone as verified
          await otpService.markPhoneVerified(authData.user.id, phoneNumber);

          setStep("complete");
          toast({
            title: "Account created",
            description: "Your phone has been verified successfully",
          });

          // Redirect to onboarding
          setTimeout(() => navigate("/onboarding/welcome"), 1500);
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
      <Card className="w-full max-w-md mx-auto">
        <CardHeader>
          <CardTitle>Enter Verification Code</CardTitle>
          <CardDescription>
            We sent a 6-digit code to {phoneNumber}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex justify-center">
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
          </div>
          <Button
            className="w-full"
            onClick={onVerifyOTP}
            disabled={isLoading || otpCode.length !== 6}
          >
            {isLoading && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
            Verify Code
          </Button>
          <Button
            variant="ghost"
            className="w-full"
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
      <Card className="w-full max-w-md mx-auto">
        <CardHeader>
          <CardTitle>Phone Verified ✓</CardTitle>
          <CardDescription>Redirecting to setup...</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex justify-center">
            <CircularProgress className="h-8 w-8 animate-spin text-primary" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-md mx-auto">
      <CardHeader>
        <CardTitle>Create Account</CardTitle>
        <CardDescription>Sign up with your phone number</CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmitPhone)} className="space-y-4">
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
                    <div className="relative">
                      <PhoneIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="+254712345678"
                        className="pl-10"
                        {...field}
                      />
                    </div>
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
                    <div className="relative">
                      <MailIcon className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                      <Input
                        type="email"
                        placeholder="john@example.com"
                        className="pl-10"
                        {...field}
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
              Send Verification Code
            </Button>
            <div className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Button
                variant="link"
                className="p-0 h-auto"
                onClick={() => navigate("/auth")}
              >
                Continue with email
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
