import { useState, useEffect } from "react";

import ErrorIcon from "@mui/icons-material/Error";
import MailIcon from "@mui/icons-material/Mail";

import { useToast } from "@/hooks/useToast";
import {
  generateVerificationCode,
  verifyEmailCode as verifyEmailCodeApi,
  resendVerificationCode,
} from "@/lib/api/verification";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";
import { VerificationCodeInput, ResendSection } from "./VerificationCodeInput";

interface EmailVerificationStepProps {
    email: string;
    userId: string;
    onVerified: () => void;
    onBack?: () => void;
}

export function EmailVerificationStep({
    email,
    userId,
    onVerified,
    onBack,
}: EmailVerificationStepProps) {
    const [code, setCode] = useState(["", "", "", "", "", ""]);
    const [isVerifying, setIsVerifying] = useState(false);
    const [isResending, setIsResending] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null);
    const [resendCooldown, setResendCooldown] = useState(0);
    const [codeGenerated, setCodeGenerated] = useState(false);
    const [challengeId, setChallengeId] = useState<string | null>(null);
    const { toast } = useToast();

    // Generate initial verification code on mount
    useEffect(() => {
        const generateAndSendCode = async () => {
            setIsResending(true);
            setError(null);

            try {
                const responseData = await generateVerificationCode(userId, email);

                if (!responseData) {
                    throw new Error("No data returned from code generation");
                }

                if (!responseData.success || !responseData.challengeId) {
                    throw new Error(responseData.message || "Failed to generate code");
                }

                // The backend now sends the verification email server-side and
                // does NOT return the code in production (an OTP in the API
                // response defeats email verification). The client no longer
                // emails it. In dev the backend echoes the code so we can log it.
                if (import.meta.env.DEV && responseData.code) {
                    const { prodConsole } = await import("@/lib/production-logger");
                    prodConsole.info(`Verification code for ${email}: ${responseData.code}`);
                }

                setChallengeId(responseData.challengeId);
                setCodeGenerated(true);
                toast({
                    title: "Verification Code Sent",
                    description: `A 6-digit code has been sent to ${email}`,
                });
            } catch (err) {
                const { prodConsole } = await import("@/lib/production-logger");
                prodConsole.error("Failed to generate verification code:", err);
                setError(
                    err instanceof Error
                        ? err.message
                        : "Failed to send verification code"
                );
                toast({
                    title: "Error",
                    description: "Failed to send verification code. Please try again.",
                    variant: "destructive",
                });
            } finally {
                setIsResending(false);
            }
        };

        if (!codeGenerated) {
            void generateAndSendCode(); // void: generateAndSendCode catches and surfaces its own errors
        }
    }, [codeGenerated, email, userId, toast]);

    // Countdown timer for resend cooldown
    useEffect(() => {
        if (resendCooldown > 0) {
            const timer = setTimeout(() => {
                setResendCooldown((prev) => prev - 1);
            }, 1000);
            return () => clearTimeout(timer);
        }
    }, [resendCooldown]);

    const verifyCode = async (codeString: string) => {
        if (!challengeId) return;
        setIsVerifying(true);
        setError(null);

        try {
            const responseData = await verifyEmailCodeApi(userId, email, codeString, challengeId);

            if (!responseData) {
                throw new Error("No response from verification");
            }

            if (responseData.success) {
                toast({
                    title: "Email Verified!",
                    description: "Your email has been successfully verified.",
                });
                onVerified();
            } else {
                setError(responseData.message || "Invalid verification code");

                if (responseData.attempts_remaining !== undefined) {
                    setAttemptsRemaining(responseData.attempts_remaining);
                }

                setCode(["", "", "", "", "", ""]);

                if (responseData.error === "code_expired") {
                    toast({
                        title: "Code Expired",
                        description: "Please request a new verification code.",
                        variant: "destructive",
                    });
                } else if (responseData.error === "max_attempts_exceeded") {
                    toast({
                        title: "Too Many Attempts",
                        description: "Please request a new verification code.",
                        variant: "destructive",
                    });
                }
            }
        } catch (err) {
            const { prodConsole } = await import("@/lib/production-logger");
            prodConsole.error("Verification error:", err);
            setError(
                err instanceof Error ? err.message : "Failed to verify code"
            );
            setCode(["", "", "", "", "", ""]);
        } finally {
            setIsVerifying(false);
        }
    };

    const handleResend = async () => {
        if (resendCooldown > 0 || !challengeId) return;

        setIsResending(true);
        setError(null);

        try {
            const responseData = await resendVerificationCode(userId, email, challengeId);

            if (responseData.success) {
                if (responseData.challengeId) setChallengeId(responseData.challengeId);
                setCode(["", "", "", "", "", ""]);
                toast({
                    title: "Code Resent",
                    description: `A new verification code has been sent to ${email}`,
                });
                setResendCooldown(60);
            } else if (responseData.error === "rate_limited") {
                setError(responseData.message || "Please wait before requesting another code");
                if (responseData.retry_after_seconds) {
                    setResendCooldown(responseData.retry_after_seconds);
                }
            }
        } catch (err) {
            const { prodConsole } = await import("@/lib/production-logger");
            prodConsole.error("Resend error:", err);
            toast({
                title: "Error",
                description: "Failed to resend code. Please try again.",
                variant: "destructive",
            });
        } finally {
            setIsResending(false);
        }
    };

    return (
        <Card sx={{ maxWidth: 'md', mx: 'auto' }}>
            <CardHeader sx={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
                    <Box sx={{ p: 1.5, borderRadius: '50%', bgcolor: 'action.selected' }}>
                        <MailIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
                    </Box>
                </Box>
                <CardTitle sx={{ fontSize: '1.5rem' }}>Verify Your Email</CardTitle>
                <CardDescription>
                    We've sent a 6-digit verification code to
                    <br />
                    <Box component="span" sx={{ fontWeight: 600, color: 'text.primary' }}>{email}</Box>
                </CardDescription>
            </CardHeader>

            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                {error && (
                    <Alert variant="destructive">
                        <ErrorIcon sx={{ height: 16, width: 16 }} />
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                )}

                {attemptsRemaining !== null && attemptsRemaining < 5 && (
                    <Alert>
                        <AlertDescription>
                            {attemptsRemaining} attempts remaining
                        </AlertDescription>
                    </Alert>
                )}

                <VerificationCodeInput
                    code={code}
                    setCode={setCode}
                    isVerifying={isVerifying}
                    onVerify={(codeString) => { void verifyCode(codeString); }}
                    setError={setError}
                />

                <ResendSection
                    isResending={isResending}
                    resendCooldown={resendCooldown}
                    onResend={() => { void handleResend(); }}
                />

                {onBack && (
                    <Button
                        variant="outline"
                        onClick={onBack}
                        sx={{ width: '100%' }}
                        disabled={isVerifying || isResending}
                    >
                        Back to Signup
                    </Button>
                )}
            </CardContent>
        </Card>
    );
}
