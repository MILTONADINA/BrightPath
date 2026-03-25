import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import { useNavigate } from "react-router-dom";
import { EmailVerificationStep } from "@/components/auth/EmailVerificationStep";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/useToast";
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
import { PasswordInput } from "@/components/auth/PasswordInput";
import { z } from "zod";
import Box from "@mui/material/Box";

// Simplified signup schema - just email, first name, last name
const signupSchema = z.object({
    firstName: z.string().trim().min(2, "First name must be at least 2 characters"),
    lastName: z.string().trim().min(2, "Last name must be at least 2 characters"),
    email: z.string().trim().email("Please enter a valid email address"),
});

type SignupForm = z.infer<typeof signupSchema>;

type SignupStep = "initial" | "email_verification" | "password_creation" | "complete";

export default function NewSignupFlow() {
    const navigate = useNavigate();
    const { toast } = useToast();

    const [currentStep, setCurrentStep] = useState<SignupStep>("initial");
    const [formData, setFormData] = useState<SignupForm>({
        firstName: "",
        lastName: "",
        email: "",
    });
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [userId, setUserId] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const validateInitialForm = () => {
        try {
            signupSchema.parse(formData);
            setErrors({});
            return true;
        } catch (error) {
            if (error instanceof z.ZodError) {
                const fieldErrors: Record<string, string> = {};
                error.errors.forEach((err) => {
                    if (err.path[0]) {
                        fieldErrors[err.path[0] as string] = err.message;
                    }
                });
                setErrors(fieldErrors);
            }
            return false;
        }
    };

    const handleInitialSignup = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!validateInitialForm()) {
            toast({
                title: "Validation Error",
                description: "Please check the form for errors",
                variant: "destructive",
            });
            return;
        }

        setIsLoading(true);

        try {
            const fullName = `${formData.firstName} ${formData.lastName}`.trim();
            const normalizedEmail = formData.email.trim().toLowerCase();

            // Create auth user WITHOUT password (temporary)
            // Password will be set in step 3
            const { data: authData, error: signUpError } = await supabase.auth.signUp({
                email: normalizedEmail,
                password: crypto.randomUUID(), // Temporary random password
                options: {
                    data: {
                        full_name: fullName,
                        email_verified: false,
                    },
                    emailRedirectTo: `${window.location.origin}/verify-email`,
                },
            });

            if (signUpError) throw signUpError;
            if (!authData.user) throw new Error("Failed to create account");

            setUserId(authData.user.id);

            // Move to email verification step
            setCurrentStep("email_verification");

            toast({
                title: "Account Created",
                description: "Please verify your email to continue",
            });
        } catch (error) {
            const { prodConsole } = await import("@/lib/production-logger");
            prodConsole.error("Signup error:", error);
            toast({
                title: "Signup Failed",
                description:
                    error instanceof Error
                        ? error.message
                        : "Failed to create account",
                variant: "destructive",
            });
        } finally {
            setIsLoading(false);
        }
    };

    const handleEmailVerified = () => {
        // Move to password creation step
        setCurrentStep("password_creation");
        toast({
            title: "Email Verified",
            description: "Now create a secure password for your account",
        });
    };

    const handlePasswordCreation = async (e: React.FormEvent) => {
        e.preventDefault();

        // Validate password
        if (password.length < 8) {
            toast({
                title: "Invalid Password",
                description: "Password must be at least 8 characters",
                variant: "destructive",
            });
            return;
        }

        if (password !== confirmPassword) {
            toast({
                title: "Passwords Don't Match",
                description: "Please make sure both passwords match",
                variant: "destructive",
            });
            return;
        }

        setIsLoading(true);

        try {
            if (!userId) throw new Error("No user ID found");

            // Update user password via Supabase Auth Admin API
            // Note: This requires a backend endpoint or edge function
            // For now, we'll update via auth.updateUser()
            const { error: updateError } = await supabase.auth.updateUser({
                password: password,
            });

            if (updateError) throw updateError;

            toast({
                title: "Password Created",
                description: "Your account is now fully set up!",
            });

            // Redirect to onboarding
            navigate("/onboarding/school-admin");
        } catch (error) {
            const { prodConsole } = await import("@/lib/production-logger");
            prodConsole.error("Password creation error:", error);
            toast({
                title: "Error",
                description:
                    error instanceof Error
                        ? error.message
                        : "Failed to set password",
                variant: "destructive",
            });
        } finally {
            setIsLoading(false);
        }
    };

    // Render based on current step
    if (currentStep === "email_verification" && userId) {
        return (
            <Box sx={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', p: 2, background: 'linear-gradient(to bottom right, hsl(var(--primary) / 0.05), var(--background), hsl(var(--secondary) / 0.05))' }}>
                <EmailVerificationStep
                    email={formData.email}
                    userId={userId}
                    onVerified={handleEmailVerified}
                    onBack={() => setCurrentStep("initial")}
                />
            </Box>
        );
    }

    if (currentStep === "password_creation") {
        return (
            <Box sx={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', p: 2, background: 'linear-gradient(to bottom right, hsl(var(--primary) / 0.05), var(--background), hsl(var(--secondary) / 0.05))' }}>
                <Card sx={{ maxWidth: 'md', width: '100%' }}>
                    <CardHeader sx={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
                            <Box sx={{ p: 1.5, borderRadius: '9999px', bgcolor: 'primary.light', opacity: 0.1 }}>
                                <PersonAddIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
                            </Box>
                        </Box>
                        <CardTitle sx={{ fontSize: '1.5rem' }}>Create Your Password</CardTitle>
                        <CardDescription>
                            Choose a strong password to secure your account
                        </CardDescription>
                    </CardHeader>

                    <CardContent>
                        <Box component="form" onSubmit={handlePasswordCreation} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <PasswordInput
                                id="password"
                                label="Password *"
                                value={password}
                                onChange={setPassword}
                                placeholder="At least 8 characters"
                                required
                                showStrength={true}
                            />

                            <PasswordInput
                                id="confirmPassword"
                                label="Confirm Password *"
                                value={confirmPassword}
                                onChange={setConfirmPassword}
                                placeholder="Re-enter your password"
                                required
                                showStrength={false}
                                matchValue={password}
                                showMatchIndicator={true}
                            />

                            <Button
                                type="submit"
                                sx={{ width: '100%' }}
                                disabled={isLoading || !password || !confirmPassword}
                            >
                                {isLoading && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
                                {isLoading ? "Creating..." : "Create Password"}
                            </Button>
                        </Box>
                    </CardContent>
                </Card>
            </Box>
        );
    }

    // Initial signup form (Step 1)
    return (
        <Box sx={{ display: 'flex', minHeight: '100vh', alignItems: 'center', justifyContent: 'center', p: 2, background: 'linear-gradient(to bottom right, hsl(var(--primary) / 0.05), var(--background), hsl(var(--secondary) / 0.05))' }}>
            <Card sx={{ maxWidth: 'md', width: '100%' }}>
                <CardHeader sx={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
                        <Box sx={{ p: 1.5, borderRadius: '9999px', bgcolor: 'primary.50' }}>
                            <PersonAddIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
                        </Box>
                    </Box>
                    <CardTitle sx={{ fontSize: '1.5rem' }}>Create Your Account</CardTitle>
                    <CardDescription>
                        Get started with BrightPath School Management
                    </CardDescription>
                </CardHeader>

                <CardContent>
                    <Box component="form" onSubmit={handleInitialSignup} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="firstName">First Name *</Label>
                                <Input
                                    id="firstName"
                                    type="text"
                                    placeholder="John"
                                    value={formData.firstName}
                                    onChange={(e) =>
                                        setFormData({ ...formData, firstName: e.target.value })
                                    }
                                    sx={{ height: 44 }}
                                    required
                                />
                                {errors.firstName && (
                                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.firstName}</Box>
                                )}
                            </Box>

                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label htmlFor="lastName">Last Name *</Label>
                                <Input
                                    id="lastName"
                                    type="text"
                                    placeholder="Doe"
                                    value={formData.lastName}
                                    onChange={(e) =>
                                        setFormData({ ...formData, lastName: e.target.value })
                                    }
                                    sx={{ height: 44 }}
                                    required
                                />
                                {errors.lastName && (
                                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.lastName}</Box>
                                )}
                            </Box>
                        </Box>

                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="email">Email Address *</Label>
                            <Input
                                id="email"
                                type="email"
                                placeholder="admin@yourschool.edu"
                                value={formData.email}
                                onChange={(e) =>
                                    setFormData({ ...formData, email: e.target.value })
                                }
                                sx={{ height: 44 }}
                                required
                            />
                            {errors.email && (
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.email}</Box>
                            )}
                        </Box>

                        <Button type="submit" sx={{ width: '100%' }} disabled={isLoading}>
                            {isLoading && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
                            {isLoading ? "Creating Account..." : "Continue"}
                        </Button>

                        <Box sx={{ textAlign: 'center' }}>
                            <Button
                                type="button"
                                variant="link"
                                onClick={() => navigate("/auth")}
                                sx={{ fontSize: '0.875rem' }}
                            >
                                Already have an account? Sign in
                            </Button>
                        </Box>
                    </Box>
                </CardContent>
            </Card>
        </Box>
    );
}
