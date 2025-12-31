import { useState, useEffect } from "react";
import ApartmentIcon from "@mui/icons-material/Apartment";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import SchoolIcon from "@mui/icons-material/School";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

/**
 * Setup Page for OAuth Users Without Profiles
 * 
 * Handles the case where a user signs in via OAuth (Google, Azure, etc.)
 * but doesn't have a profile/tenant yet. This is the landing page after
 * AuthCallback detects missing profile.
 * 
 * Fixes: BLOCKER-005, BLOCKER-006 from onboarding audit
 */
export default function Setup() {
    const { user, profile, refreshUserData } = useAuth();
    const navigate = useNavigate();
    const { toast } = useToast();
    const [loading, setLoading] = useState(true);
    const [setupChoice, setSetupChoice] = useState<'standalone' | 'group' | null>(null);

    useEffect(() => {
        const checkUserStatus = async () => {
            if (!user) {
                // No user logged in, redirect to auth
                navigate("/auth", { replace: true });
                return;
            }

            // If user already has a profile with tenant, redirect to appropriate dashboard
            if (profile?.tenant_id) {
                toast({
                    title: "Already Set Up",
                    description: "Your account is already configured. Redirecting...",
                });
                navigate("/dashboard", { replace: true });
                return;
            }

            setLoading(false);
        };

        checkUserStatus();
    }, [user, profile, navigate, toast]);

    const handleSetupChoice = (choice: 'standalone' | 'group') => {
        setSetupChoice(choice);

        // Redirect to appropriate onboarding flow
        if (choice === 'standalone') {
            navigate('/onboarding/standalone/school');
        } else {
            navigate('/onboarding/group/organization');
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary/5 via-background to-secondary/5">
                <Card className="w-full max-w-md">
                    <CardContent className="flex items-center justify-center py-12">
                        <CircularProgress className="h-8 w-8 animate-spin text-primary" />
                    </CardContent>
                </Card>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-primary/5 via-background to-secondary/5">
            <Card className="w-full max-w-2xl">
                <CardHeader className="text-center">
                    <CardTitle className="text-2xl md:text-3xl">Complete Your Account Setup</CardTitle>
                    <CardDescription className="text-base">
                        You've successfully signed in, but we need a bit more information to set up your school account.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <Alert>
                        <ErrorIcon className="h-4 w-4" />
                        <AlertDescription>
                            <strong>Welcome, {user?.user_metadata?.full_name || user?.email}!</strong>
                            <br />
                            Choose how you'd like to use BrightPath:
                        </AlertDescription>
                    </Alert>

                    <div className="grid gap-4 md:grid-cols-2">
                        <Card
                            className="cursor-pointer transition-all hover:border-primary hover:shadow-lg border-2"
                            onClick={() => handleSetupChoice('standalone')}
                        >
                            <CardContent className="p-6">
                                <div className="flex flex-col items-center text-center space-y-4">
                                    <div className="p-3 rounded-lg bg-primary/10">
                                        <SchoolIcon className="h-8 w-8 text-primary" />
                                    </div>
                                    <div>
                                        <h3 className="font-semibold text-lg mb-2">Standalone School</h3>
                                        <p className="text-sm text-muted-foreground">
                                            Set up and manage a single school with full administrative control.
                                        </p>
                                    </div>
                                    <Button className="w-full">Choose This Option</Button>
                                </div>
                            </CardContent>
                        </Card>

                        <Card
                            className="cursor-pointer transition-all hover:border-primary hover:shadow-lg border-2"
                            onClick={() => handleSetupChoice('group')}
                        >
                            <CardContent className="p-6">
                                <div className="flex flex-col items-center text-center space-y-4">
                                    <div className="p-3 rounded-lg bg-primary/10">
                                        <ApartmentIcon className="h-8 w-8 text-primary" />
                                    </div>
                                    <div>
                                        <h3 className="font-semibold text-lg mb-2">Group of Schools</h3>
                                        <p className="text-sm text-muted-foreground">
                                            Manage multiple schools under one organization with centralized oversight.
                                        </p>
                                    </div>
                                    <Button className="w-full">Choose This Option</Button>
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    <div className="text-center text-sm text-muted-foreground">
                        <p>Need help deciding? <a href="/contact" className="text-primary hover:underline">Contact us</a></p>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
