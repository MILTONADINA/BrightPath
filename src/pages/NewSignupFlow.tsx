import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import { useNavigate } from "react-router-dom";
import { EmailVerificationStep } from "@/components/auth/EmailVerificationStep";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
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
            <div className="flex min-h-screen items-center justify-center p-4 bg-gradient-to-br from-primary/5 via-background to-secondary/5">
                <EmailVerificationStep
                    email={formData.email}
                    userId={userId}
                    onVerified={handleEmailVerified}
                    onBack={() => setCurrentStep("initial")}
                />
            </div>
        );
    }

    if (currentStep === "password_creation") {
        return (
            <div className="flex min-h-screen items-center justify-center p-4 bg-gradient-to-br from-primary/5 via-background to-secondary/5">
                <Card className="max-w-md w-full">
                    <CardHeader className="text-center space-y-2">
                        <div className="flex justify-center mb-4">
                            <div className="p-3 rounded-full bg-primary/10">
                                <PersonAddIcon className="h-8 w-8 text-primary" />
                            </div>
                        </div>
                        <CardTitle className="text-2xl">Create Your Password</CardTitle>
                        <CardDescription>
                            Choose a strong password to secure your account
                        </CardDescription>
                    </CardHeader>

                    <CardContent>
                        <form onSubmit={handlePasswordCreation} className="space-y-4">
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
                                className="w-full"
                                disabled={isLoading || !password || !confirmPassword}
                            >
                                {isLoading && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                                {isLoading ? "Creating..." : "Create Password"}
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            </div>
        );
    }

    // Initial signup form (Step 1)
    return (
        <div className="flex min-h-screen items-center justify-center p-4 bg-gradient-to-br from-primary/5 via-background to-secondary/5">
            <Card className="max-w-md w-full">
                <CardHeader className="text-center space-y-2">
                    <div className="flex justify-center mb-4">
                        <div className="p-3 rounded-full bg-primary/10">
                            <PersonAddIcon className="h-8 w-8 text-primary" />
                        </div>
                    </div>
                    <CardTitle className="text-2xl">Create Your Account</CardTitle>
                    <CardDescription>
                        Get started with BrightPath School Management
                    </CardDescription>
                </CardHeader>

                <CardContent>
                    <form onSubmit={handleInitialSignup} className="space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-2">
                                <Label htmlFor="firstName">First Name *</Label>
                                <Input
                                    id="firstName"
                                    type="text"
                                    placeholder="John"
                                    value={formData.firstName}
                                    onChange={(e) =>
                                        setFormData({ ...formData, firstName: e.target.value })
                                    }
                                    className="h-11"
                                    required
                                />
                                {errors.firstName && (
                                    <p className="text-sm text-destructive">{errors.firstName}</p>
                                )}
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="lastName">Last Name *</Label>
                                <Input
                                    id="lastName"
                                    type="text"
                                    placeholder="Doe"
                                    value={formData.lastName}
                                    onChange={(e) =>
                                        setFormData({ ...formData, lastName: e.target.value })
                                    }
                                    className="h-11"
                                    required
                                />
                                {errors.lastName && (
                                    <p className="text-sm text-destructive">{errors.lastName}</p>
                                )}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="email">Email Address *</Label>
                            <Input
                                id="email"
                                type="email"
                                placeholder="admin@yourschool.edu"
                                value={formData.email}
                                onChange={(e) =>
                                    setFormData({ ...formData, email: e.target.value })
                                }
                                className="h-11"
                                required
                            />
                            {errors.email && (
                                <p className="text-sm text-destructive">{errors.email}</p>
                            )}
                        </div>

                        <Button type="submit" className="w-full" disabled={isLoading}>
                            {isLoading && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                            {isLoading ? "Creating Account..." : "Continue"}
                        </Button>

                        <div className="text-center">
                            <Button
                                type="button"
                                variant="link"
                                onClick={() => navigate("/auth")}
                                className="text-sm"
                            >
                                Already have an account? Sign in
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
