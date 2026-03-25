import { useState, useEffect, useRef } from "react";

import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import MailIcon from "@mui/icons-material/Mail";

import { useToast } from "@/hooks/useToast";
import {
  generateVerificationCode,
  verifyEmailCode as verifyEmailCodeApi,
  resendVerificationCode,
} from "@/lib/api/verification";
import { sendVerificationEmail } from "@/lib/services/edgeFunctionService";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";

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
    const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(
        null
    );
    const [resendCooldown, setResendCooldown] = useState(0);
    const [codeGenerated, setCodeGenerated] = useState(false);
    const { toast } = useToast();

    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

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
    
                if (!responseData.success) {
                    throw new Error(responseData.message || "Failed to generate code");
                }
    
                // Send email via Edge Function
                if (responseData.code) {
                    try {
                        await sendVerificationEmail({
                            to: email,
                            code: responseData.code,
                            firstName: email.split('@')[0], // Extract name from email as fallback
                        });
                    } catch (emailErr) {
                        import("@/lib/production-logger").then(({ prodConsole }) => prodConsole.error('Email sending error:', emailErr)).catch(() => {});
                        // Continue - code is still valid
                    }
                }
    
                // In development, log the code to console
                if (import.meta.env.DEV && responseData.code) {
                    const { prodConsole } = await import("@/lib/production-logger");
                    prodConsole.info(`Verification code for ${email}: ${responseData.code}`);
                }
    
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
            generateAndSendCode();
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



    const handleCodeChange = (index: number, value: string) => {
        // Only allow digits
        if (value && !/^\d$/.test(value)) return;

        const newCode = [...code];
        newCode[index] = value;
        setCode(newCode);
        setError(null);

        // Auto-focus next input
        if (value && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }

        // Auto-verify when all 6 digits entered
        if (newCode.every((digit) => digit !== "") && value) {
            verifyCode(newCode.join(""));
        }
    };

    const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
        if (e.key === "Backspace") {
            if (!code[index] && index > 0) {
                // Move to previous input if current is empty
                inputRefs.current[index - 1]?.focus();
            } else {
                // Clear current input
                const newCode = [...code];
                newCode[index] = "";
                setCode(newCode);
            }
        } else if (e.key === "ArrowLeft" && index > 0) {
            inputRefs.current[index - 1]?.focus();
        } else if (e.key === "ArrowRight" && index < 5) {
            inputRefs.current[index + 1]?.focus();
        }
    };

    const handlePaste = (e: React.ClipboardEvent) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData("text").trim();

        // Check if pasted data is exactly 6 digits
        if (/^\d{6}$/.test(pastedData)) {
            const newCode = pastedData.split("");
            setCode(newCode);
            setError(null);

            // Focus last input
            inputRefs.current[5]?.focus();

            // Auto-verify
            verifyCode(pastedData);
        }
    };

    const verifyCode = async (codeString: string) => {
        setIsVerifying(true);
        setError(null);

        try {
            const responseData = await verifyEmailCodeApi(userId, email, codeString);

            if (!responseData) {
                throw new Error("No response from verification");
            }

            if (responseData.success) {
                toast({
                    title: "Email Verified!",
                    description: "Your email has been successfully verified.",
                });

                // Call onVerified callback
                onVerified();
            } else {
                // Handle verification failure
                setError(responseData.message || "Invalid verification code");

                if (responseData.attempts_remaining !== undefined) {
                    setAttemptsRemaining(responseData.attempts_remaining);
                }

                // Clear code inputs on error
                setCode(["", "", "", "", "", ""]);
                inputRefs.current[0]?.focus();

                // Show specific error messages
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
            inputRefs.current[0]?.focus();
        } finally {
            setIsVerifying(false);
        }
    };

    const handleResend = async () => {
        if (resendCooldown > 0) return;

        setIsResending(true);
        setError(null);

        try {
            const responseData = await resendVerificationCode(userId, email);

            if (responseData.success) {
                // Clear current code
                setCode(["", "", "", "", "", ""]);
                inputRefs.current[0]?.focus();

                toast({
                    title: "Code Resent",
                    description: `A new verification code has been sent to ${email}`,
                });

                // Set cooldown
                setResendCooldown(60); // 1 minute cooldown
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
                {/* Error Alert */}
                {error && (
                    <Alert variant="destructive">
                        <ErrorIcon sx={{ height: 16, width: 16 }} />
                        <AlertDescription>{error}</AlertDescription>
                    </Alert>
                )}

                {/* Attempts Remaining */}
                {attemptsRemaining !== null && attemptsRemaining < 5 && (
                    <Alert>
                        <AlertDescription>
                            {attemptsRemaining} attempts remaining
                        </AlertDescription>
                    </Alert>
                )}

                {/* Code Input */}
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor="code-0" sx={{ textAlign: 'center', display: 'block' }}>
                        Enter Verification Code
                    </Label>
                    <Box
                        sx={{ display: 'flex', justifyContent: 'center', gap: 1 }}
                        onPaste={handlePaste}
                    >
                        {code.map((digit, index) => (
                            <Input
                                key={`code-input-${index}`}
                                id={`code-${index}`}
                                ref={(el) => (inputRefs.current[index] = el)}
                                type="text"
                                inputMode="numeric"
                                maxLength={1}
                                value={digit}
                                onChange={(e) => handleCodeChange(index, e.target.value)}
                                onKeyDown={(e) => handleKeyDown(index, e)}
                                sx={{ width: 48, height: 56, textAlign: 'center', fontSize: '1.125rem', fontWeight: 600 }}
                                disabled={isVerifying}
                                aria-label={`Digit ${index + 1}`}
                            />
                        ))}
                    </Box>
                    <Box component="p" sx={{ fontSize: '0.75rem', textAlign: 'center', color: 'text.secondary' }}>
                        Code expires in 24 hours
                    </Box>
                </Box>

                {/* Verify Button */}
                <Button
                    onClick={() => verifyCode(code.join(""))}
                    disabled={code.some((d) => !d) || isVerifying}
                    sx={{ width: '100%' }}
                >
                    {isVerifying && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
                    {isVerifying ? "Verifying..." : "Verify Email"}
                </Button>

                {/* Resend Section */}
                <Box sx={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                        Didn't receive the code?
                    </Box>
                    <Button
                        variant="link"
                        onClick={handleResend}
                        disabled={isResending || resendCooldown > 0}
                        sx={{ height: 'auto', p: 0 }}
                    >
                        {isResending ? (
                            <>
                                <CircularProgress sx={{ mr: 1, height: 12, width: 12, animation: 'spin 1s linear infinite' }} />
                                Resending...
                            </>
                        ) : resendCooldown > 0 ? (
                            `Resend code in ${resendCooldown}s`
                        ) : (
                            "Resend Code"
                        )}
                    </Button>
                </Box>

                {/* Back Button */}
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
