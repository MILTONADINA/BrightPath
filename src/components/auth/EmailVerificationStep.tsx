import { useState, useEffect, useRef } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import MailIcon from "@mui/icons-material/Mail";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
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
    const navigate = useNavigate();
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

    // Generate initial verification code on mount
    useEffect(() => {
        if (!codeGenerated) {
            generateAndSendCode();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [codeGenerated]);

    // Countdown timer for resend cooldown
    useEffect(() => {
        if (resendCooldown > 0) {
            const timer = setTimeout(() => {
                setResendCooldown((prev) => prev - 1);
            }, 1000);
            return () => clearTimeout(timer);
        }
    }, [resendCooldown]);

    const generateAndSendCode = async () => {
        setIsResending(true);
        setError(null);

        try {
            const { data, error: rpcError } = await supabase.rpc(
                "generate_verification_code",
                {
                    p_user_id: userId,
                    p_email: email,
                }
            );

            if (rpcError) throw rpcError;

            if (!data) {
                throw new Error("No data returned from code generation");
            }

            // Type assertion for the RPC response
            const responseData = data as {
                success: boolean;
                code?: string;
                error?: string;
                message?: string;
            };

            if (!responseData.success) {
                throw new Error(responseData.message || "Failed to generate code");
            }

            // Send email via Edge Function
            if (responseData.code) {
                try {
                    const { data: emailData, error: emailError } = await supabase.functions.invoke(
                        'send-verification-email',
                        {
                            body: {
                                to: email,
                                code: responseData.code,
                                firstName: email.split('@')[0], // Extract name from email as fallback
                            },
                        }
                    );

                    if (emailError) {
                        console.error('Email sending failed:', emailError);
                        // Don't throw - code is still valid even if email fails
                    }
                } catch (emailErr) {
                    console.error('Email sending error:', emailErr);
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
            const { data, error: rpcError } = await supabase.rpc("verify_email_code", {
                p_user_id: userId,
                p_email: email,
                p_code: codeString,
            });

            if (rpcError) throw rpcError;

            if (!data) {
                throw new Error("No response from verification");
            }

            // Type assertion for the RPC response
            const responseData = data as {
                success: boolean;
                error?: string;
                message?: string;
                attempts_remaining?: number;
            };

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
            const { data, error: rpcError } = await supabase.rpc(
                "resend_verification_code",
                {
                    p_user_id: userId,
                    p_email: email,
                }
            );

            if (rpcError) throw rpcError;

            const responseData = data as {
                success: boolean;
                error?: string;
                message?: string;
                retry_after_seconds?: number;
            };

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
        <Card className="max-w-md mx-auto">
            <CardHeader className="text-center space-y-2">
                <div className="flex justify-center mb-4">
                    <div className="p-3 rounded-full bg-primary/10">
                        <MailIcon className="h-8 w-8 text-primary" />
                    </div>
                </div>
                <CardTitle className="text-2xl">Verify Your Email</CardTitle>
                <CardDescription>
                    We've sent a 6-digit verification code to
                    <br />
                    <span className="font-semibold text-foreground">{email}</span>
                </CardDescription>
            </CardHeader>

            <CardContent className="space-y-6">
                {/* Error Alert */}
                {error && (
                    <Alert variant="destructive">
                        <ErrorIcon className="h-4 w-4" />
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
                <div className="space-y-2">
                    <Label htmlFor="code-0" className="text-center block">
                        Enter Verification Code
                    </Label>
                    <div
                        className="flex justify-center gap-2"
                        onPaste={handlePaste}
                    >
                        {code.map((digit, index) => (
                            <Input
                                key={index}
                                id={`code-${index}`}
                                ref={(el) => (inputRefs.current[index] = el)}
                                type="text"
                                inputMode="numeric"
                                maxLength={1}
                                value={digit}
                                onChange={(e) => handleCodeChange(index, e.target.value)}
                                onKeyDown={(e) => handleKeyDown(index, e)}
                                className="w-12 h-14 text-center text-lg font-semibold"
                                disabled={isVerifying}
                                aria-label={`Digit ${index + 1}`}
                            />
                        ))}
                    </div>
                    <p className="text-xs text-center text-muted-foreground">
                        Code expires in 24 hours
                    </p>
                </div>

                {/* Verify Button */}
                <Button
                    onClick={() => verifyCode(code.join(""))}
                    disabled={code.some((d) => !d) || isVerifying}
                    className="w-full"
                >
                    {isVerifying && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                    {isVerifying ? "Verifying..." : "Verify Email"}
                </Button>

                {/* Resend Section */}
                <div className="text-center space-y-2">
                    <p className="text-sm text-muted-foreground">
                        Didn't receive the code?
                    </p>
                    <Button
                        variant="link"
                        onClick={handleResend}
                        disabled={isResending || resendCooldown > 0}
                        className="h-auto p-0"
                    >
                        {isResending ? (
                            <>
                                <CircularProgress className="mr-2 h-3 w-3 animate-spin" />
                                Resending...
                            </>
                        ) : resendCooldown > 0 ? (
                            `Resend code in ${resendCooldown}s`
                        ) : (
                            "Resend Code"
                        )}
                    </Button>
                </div>

                {/* Back Button */}
                {onBack && (
                    <Button
                        variant="outline"
                        onClick={onBack}
                        className="w-full"
                        disabled={isVerifying || isResending}
                    >
                        Back to Signup
                    </Button>
                )}
            </CardContent>
        </Card>
    );
}
