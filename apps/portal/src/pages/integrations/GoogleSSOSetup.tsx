import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/lib/auth/supabase-client"; // transitional path only
import { ceremonyUnavailable } from "@/lib/bff/web-session/provider-ceremony";
import { isBffSessionMode } from "@/lib/bff/web-session/session-mode.config";
import { useToast } from "@/hooks/useToast";
import Box from "@mui/material/Box";

export default function GoogleSSOSetup() {
  const { toast } = useToast();

  const handleGoogleSignIn = async () => {
    try {
      // FR-005: no BFF OAuth ceremony yet; BFF mode fails closed.
      const { error } = isBffSessionMode()
        ? ceremonyUnavailable("oauth")
        : await supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
              redirectTo: `${window.location.origin}/dashboard`,
              queryParams: {
                access_type: "offline",
                prompt: "consent",
              },
            },
          });

      if (error) throw error;
    } catch (error) {
      toast({
        title: "Sign-in Error",
        description: error instanceof Error ? error.message : "Failed to sign in with Google",
        variant: "destructive",
      });
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Google SSO Integration</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          Configure Google Sign-In for your application
        </Box>
      </div>

      <Alert>
        <ErrorIcon sx={{ height: 16, width: 16 }} />
        <AlertDescription>
          To enable Google SSO, you need to configure OAuth credentials in your Supabase dashboard.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>Setup Instructions</CardTitle>
          <CardDescription>Follow these steps to enable Google authentication</CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
              <CheckCircleIcon sx={{ height: 20, width: 20, color: 'primary.main', mt: 0.25 }} />
              <div>
                <Box component="p" sx={{ fontWeight: 500 }}>1. Access Supabase Dashboard</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Navigate to Authentication → Providers → Google
                </Box>
              </div>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
              <CheckCircleIcon sx={{ height: 20, width: 20, color: 'primary.main', mt: 0.25 }} />
              <div>
                <Box component="p" sx={{ fontWeight: 500 }}>2. Create Google OAuth Credentials</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Go to Google Cloud Console and create OAuth 2.0 credentials
                </Box>
              </div>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
              <CheckCircleIcon sx={{ height: 20, width: 20, color: 'primary.main', mt: 0.25 }} />
              <div>
                <Box component="p" sx={{ fontWeight: 500 }}>3. Configure Authorized URLs</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Add your site URL and callback URL to Google OAuth settings
                </Box>
              </div>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
              <CheckCircleIcon sx={{ height: 20, width: 20, color: 'primary.main', mt: 0.25 }} />
              <div>
                <Box component="p" sx={{ fontWeight: 500 }}>4. Enter Credentials in Supabase</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  Add Client ID and Client Secret to your Supabase Authentication settings
                </Box>
              </div>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', gap: 1.5, pt: 2 }}>
            <Button variant="outline" asChild>
              <a
                href="https://console.cloud.google.com/apis/credentials"
                target="_blank"
                rel="noopener noreferrer"
              >
                <OpenInNewIcon sx={{ mr: 1, height: 16, width: 16 }} />
                Google Cloud Console
              </a>
            </Button>
          </Box>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Test Google Sign-In</CardTitle>
          <CardDescription>
            Once configured, test the Google authentication flow
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={() => { void handleGoogleSignIn(); }} sx={{ width: '100%' }}>
            Sign in with Google
          </Button>
        </CardContent>
      </Card>
    </Box>
  );
}
