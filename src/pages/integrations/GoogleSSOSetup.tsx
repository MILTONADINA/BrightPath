import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export default function GoogleSSOSetup() {
  const { toast } = useToast();

  const handleGoogleSignIn = async () => {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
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
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Google SSO Integration</h1>
        <p className="text-muted-foreground">
          Configure Google Sign-In for your application
        </p>
      </div>

      <Alert>
        <ErrorIcon className="h-4 w-4" />
        <AlertDescription>
          To enable Google SSO, you need to configure OAuth credentials in your Supabase dashboard.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle>Setup Instructions</CardTitle>
          <CardDescription>Follow these steps to enable Google authentication</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            <div className="flex items-start gap-3">
              <CheckCircleIcon className="h-5 w-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium">1. Access Supabase Dashboard</p>
                <p className="text-sm text-muted-foreground">
                  Navigate to Authentication → Providers → Google
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <CheckCircleIcon className="h-5 w-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium">2. Create Google OAuth Credentials</p>
                <p className="text-sm text-muted-foreground">
                  Go to Google Cloud Console and create OAuth 2.0 credentials
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <CheckCircleIcon className="h-5 w-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium">3. Configure Authorized URLs</p>
                <p className="text-sm text-muted-foreground">
                  Add your site URL and callback URL to Google OAuth settings
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <CheckCircleIcon className="h-5 w-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium">4. Enter Credentials in Supabase</p>
                <p className="text-sm text-muted-foreground">
                  Add Client ID and Client Secret to your Supabase Authentication settings
                </p>
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <Button variant="outline" asChild>
              <a
                href="https://console.cloud.google.com/apis/credentials"
                target="_blank"
                rel="noopener noreferrer"
              >
                <OpenInNewIcon className="mr-2 h-4 w-4" />
                Google Cloud Console
              </a>
            </Button>
          </div>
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
          <Button onClick={handleGoogleSignIn} className="w-full">
            Sign in with Google
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
