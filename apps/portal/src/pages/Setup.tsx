import { useState, useEffect } from "react";
import { onActivate } from "@/lib/a11y/activate";
import ApartmentIcon from "@mui/icons-material/Apartment";
import CircularProgress from "@mui/material/CircularProgress";
import ErrorIcon from "@mui/icons-material/Error";
import SchoolIcon from "@mui/icons-material/School";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useToast } from "@/hooks/useToast";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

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
    const { user, profile } = useAuth();
    const navigate = useNavigate();
    const { toast } = useToast();
    const [loading, setLoading] = useState(true);
    const [setupChoice, setSetupChoice] = useState<'standalone' | 'group' | null>(null);

    useEffect(() => {
        const checkUserStatus = async () => {
            if (!user) {
                // No user logged in, redirect to auth
                await navigate("/auth", { replace: true });
                return;
            }

            // If user already has a profile with tenant, redirect to appropriate dashboard
            if (profile?.tenant_id) {
                toast({
                    title: "Already Set Up",
                    description: "Your account is already configured. Redirecting...",
                });
                await navigate("/dashboard", { replace: true });
                return;
            }

            setLoading(false);
        };

        checkUserStatus().catch(() => {
            setLoading(false);
        });
    }, [user, profile, navigate, toast]);

    const handleSetupChoice = (choice: 'standalone' | 'group') => {
        setSetupChoice(choice);

        // Redirect to appropriate onboarding flow
        if (choice === 'standalone') {
            void navigate('/onboarding/standalone/school'); // navigate result is handled by the router
        } else {
            void navigate('/onboarding/group/organization'); // navigate result is handled by the router
        }
    };

    if (loading) {
        return (
            <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Card sx={{ width: '100%', maxWidth: 'md' }}>
                    <CardContent sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 6 }}>
                        <CircularProgress size={32} sx={{ color: 'primary.main' }} />
                    </CardContent>
                </Card>
            </Box>
        );
    }

    return (
        <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
            <Card sx={{ width: '100%', maxWidth: '2xl' }}>
                <CardHeader sx={{ textAlign: 'center' }}>
                    <CardTitle sx={{ fontSize: { md: '1.875rem' } }}>Complete Your Account Setup</CardTitle>
                    <CardDescription sx={{ fontSize: '1rem' }}>
                        You've successfully signed in, but we need a bit more information to set up your school account.
                    </CardDescription>
                </CardHeader>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <Alert>
                        <ErrorIcon sx={{ height: 16, width: 16 }} />
                        <AlertDescription>
                            <strong>Welcome, {user?.user_metadata?.full_name || user?.email}!</strong>
                            <br />
                            Choose how you'd like to use BrightPath:
                        </AlertDescription>
                    </Alert>

                    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: 'repeat(2, 1fr)' } }}>
                        <Card
                            aria-pressed={setupChoice === 'standalone'}
                            sx={{ cursor: 'pointer', transition: 'all 150ms', border: 2, borderColor: setupChoice === 'standalone' ? 'primary.main' : 'divider', '&:hover': { borderColor: 'primary.main', boxShadow: 6 } }}
                            onClick={() => handleSetupChoice('standalone')} role="button" tabIndex={0} onKeyDown={onActivate(() => { handleSetupChoice('standalone') })}>
                            <CardContent sx={{ p: 3 }}>
                                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 2 }}>
                                    <Box sx={{ p: 1.5, borderRadius: '8px', bgcolor: 'primary.light' }}>
                                        <SchoolIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
                                    </Box>
                                    <div>
                                        <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem', mb: 1 }}>Standalone School</Box>
                                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                            Set up and manage a single school with full administrative control.
                                        </Box>
                                    </div>
                                    <Button sx={{ width: '100%' }}>Choose This Option</Button>
                                </Box>
                            </CardContent>
                        </Card>

                        <Card
                            aria-pressed={setupChoice === 'group'}
                            sx={{ cursor: 'pointer', transition: 'all 150ms', border: 2, borderColor: setupChoice === 'group' ? 'primary.main' : 'divider', '&:hover': { borderColor: 'primary.main', boxShadow: 6 } }}
                            onClick={() => handleSetupChoice('group')} role="button" tabIndex={0} onKeyDown={onActivate(() => { handleSetupChoice('group') })}>
                            <CardContent sx={{ p: 3 }}>
                                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 2 }}>
                                    <Box sx={{ p: 1.5, borderRadius: '8px', bgcolor: 'primary.light' }}>
                                        <ApartmentIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
                                    </Box>
                                    <div>
                                        <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem', mb: 1 }}>Group of Schools</Box>
                                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                            Manage multiple schools under one organization with centralized oversight.
                                        </Box>
                                    </div>
                                    <Button sx={{ width: '100%' }}>Choose This Option</Button>
                                </Box>
                            </CardContent>
                        </Card>
                    </Box>

                    <Box sx={{ textAlign: 'center', fontSize: '0.875rem', color: 'text.secondary' }}>
                        <Typography>Need help deciding? <Box component="a" href="/contact" sx={{ color: 'inherit', textDecoration: 'underline' }}>Contact us</Box></Typography>
                    </Box>
                </CardContent>
            </Card>
        </Box>
    );
}
