/**
 * Social Login Buttons component
 * Google, Microsoft, Facebook, Twitter OAuth buttons
 */

import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/useToast";
import { FcGoogle } from "react-icons/fc";
import { FaMicrosoft, FaFacebook, FaXTwitter } from "react-icons/fa6";
import { supabase } from "@/integrations/supabase/client";
import Box from "@mui/material/Box";
import type { User } from "@supabase/supabase-js";

interface SocialLoginButtonsProps {
  user: User | null;
}

export function SocialLoginButtons({ user }: SocialLoginButtonsProps) {
  const { toast } = useToast();
  const [socialLoginLoading, setSocialLoginLoading] = useState<string | null>(null);

  const handleSocialSignup = async (
    provider: "google" | "azure" | "facebook" | "twitter"
  ) => {
    if (user) {
      toast({
        title: "Already Logged In",
        description: "You'll be signed out before continuing with OAuth login.",
        variant: "default",
      });
      await supabase.auth.signOut();
      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    setSocialLoginLoading(provider);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) throw error;
    } catch (error) {
      setSocialLoginLoading(null);
      toast({
        title: "Error",
        description:
          error instanceof Error
            ? error.message
            : "Failed to initiate social login",
        variant: "destructive",
      });
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mb: 2 }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
        <Button
          type="button"
          variant="outline"
          onClick={() => handleSocialSignup("google")}
          sx={{ width: '100%', height: 48, fontSize: '1rem' }}
          disabled={socialLoginLoading !== null}
          aria-label="Sign in with Google"
        >
          {socialLoginLoading === "google" ? (
            <CircularProgress sx={{ mr: 1, height: 20, width: 20, animation: 'spin 1s linear infinite' }} />
          ) : (
            <Box component="span" sx={{ mr: '8px', height: 20, width: 20, display: 'inline-flex' }}><FcGoogle /></Box>
          )}
          <Box component="span">Google</Box>
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => handleSocialSignup("azure")}
          sx={{ width: '100%', height: 48, fontSize: '1rem' }}
          disabled={socialLoginLoading !== null}
          aria-label="Sign in with Microsoft"
        >
          {socialLoginLoading === "azure" ? (
            <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite', color: '#00A4EF' }} />
          ) : (
            <Box component="span" sx={{ mr: '8px', height: 16, width: 16, display: 'inline-flex', color: '#00A4EF' }}><FaMicrosoft /></Box>
          )}
          <Box component="span">Microsoft</Box>
        </Button>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1 }}>
        <Button
          type="button"
          variant="outline"
          onClick={() => handleSocialSignup("facebook")}
          sx={{ width: '100%', height: 48 }}
          aria-label="Sign in with Facebook"
          disabled={socialLoginLoading !== null}
        >
          {socialLoginLoading === "facebook" ? (
            <CircularProgress sx={{ height: 20, width: 20, animation: 'spin 1s linear infinite', color: '#1877F2' }} aria-hidden="true" />
          ) : (
            <Box component="span" sx={{ height: 20, width: 20, display: 'inline-flex', color: '#1877F2' }} aria-hidden="true"><FaFacebook /></Box>
          )}
          <span className="sr-only">Facebook</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => handleSocialSignup("twitter")}
          aria-label="Sign in with Twitter"
          sx={{ width: '100%', height: 48 }}
          disabled={socialLoginLoading !== null}
        >
          {socialLoginLoading === "twitter" ? (
            <CircularProgress sx={{ height: 20, width: 20, animation: 'spin 1s linear infinite' }} aria-hidden="true" />
          ) : (
            <Box component="span" sx={{ height: 20, width: 20, display: 'inline-flex' }} aria-hidden="true"><FaXTwitter /></Box>
          )}
          <span className="sr-only">Twitter</span>
        </Button>
      </Box>

      <Box sx={{ position: 'relative' }}>
        <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center' }}>
          <Box component="span" sx={{ width: '100%', borderTop: 1, borderColor: 'divider' }} />
        </Box>
        <Box sx={{ position: 'relative', display: 'flex', justifyContent: 'center', fontSize: '0.75rem', textTransform: 'uppercase' }}>
          <Box component="span" sx={{ bgcolor: 'background.default', px: 1, color: 'text.secondary' }}>
            Or continue with email
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
