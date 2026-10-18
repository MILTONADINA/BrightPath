/**
 * Social Login Buttons — renders ONLY the OAuth providers actually configured
 * for this deployment (via VITE_OAUTH_PROVIDERS → getEnabledOAuthProviders).
 * When none are configured it renders nothing, so users never see a button that
 * cannot work. Pure MUI.
 */

import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import MuiButton from "@mui/material/Button";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Divider from "@mui/material/Divider";
import { useToast } from "@/hooks/useToast";
import { FcGoogle } from "react-icons/fc";
import { FaMicrosoft, FaFacebook, FaXTwitter } from "react-icons/fa6";
import { supabase } from "@/lib/auth/supabase-client";
import { isBffWebSessionMode } from "@/lib/auth/web-session/mode";
import { CeremonyUnavailableNotice } from "./CeremonyUnavailable";
import type { User } from "@supabase/supabase-js";
import {
  getEnabledOAuthProviders,
  OAUTH_PROVIDER_META,
  type OAuthProvider,
} from "@/lib/auth/oauthProviders";

interface SocialLoginButtonsProps {
  user: User | null;
}

const ICONS: Record<OAuthProvider, JSX.Element> = {
  google: <FcGoogle />,
  azure: <FaMicrosoft />,
  facebook: <FaFacebook />,
  twitter: <FaXTwitter />,
};

export function SocialLoginButtons({ user }: SocialLoginButtonsProps) {
  const { toast } = useToast();
  const [socialLoginLoading, setSocialLoginLoading] = useState<string | null>(null);
  const providers = getEnabledOAuthProviders();

  // Honest UI: no configured providers → render nothing (email auth only).
  if (providers.length === 0) return null;

  // INV-SEC-028: no OAuth ceremony exists for a web session, so say so instead
  // of offering a button that can only fail.
  if (isBffWebSessionMode()) {
    return (
      <Box sx={{ mb: 2.5 }}>
        <CeremonyUnavailableNotice ceremony="oauth" />
      </Box>
    );
  }

  const handleSocialSignup = async (provider: OAuthProvider) => {
    setSocialLoginLoading(provider);
    try {
      if (user) {
        toast({
          title: "Already Logged In",
          description: "You'll be signed out before continuing with OAuth login.",
          variant: "default",
        });
        const { error: signOutError } = await supabase.auth.signOut();
        if (signOutError) throw signOutError;
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) throw error;
    } catch (error) {
      setSocialLoginLoading(null);
      const msg =
        error instanceof Error ? error.message : "Failed to initiate social login";
      toast({
        title: "Sign-in unavailable",
        description: /not enabled|unsupported provider/i.test(msg)
          ? `${OAUTH_PROVIDER_META[provider].label} sign-in isn't available yet. Please use email, or contact your administrator.`
          : msg,
        variant: "destructive",
      });
    }
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, mb: 2.5 }}>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: providers.length > 1 ? "1fr 1fr" : "1fr",
          gap: 1,
        }}
      >
        {providers.map((p) => (
          <MuiButton
            key={p}
            variant="outlined"
            onClick={() => { void handleSocialSignup(p); }}
            disabled={socialLoginLoading !== null}
            aria-label={`Sign in with ${OAUTH_PROVIDER_META[p].label}`}
            sx={{ height: 44, textTransform: "none", fontWeight: 500 }}
            startIcon={
              socialLoginLoading === p ? (
                <CircularProgress size={18} />
              ) : (
                <Box component="span" sx={{ display: "flex", fontSize: 18 }}>
                  {ICONS[p]}
                </Box>
              )
            }
          >
            {OAUTH_PROVIDER_META[p].label}
          </MuiButton>
        ))}
      </Box>

      <Divider>
        <Typography variant="caption" color="text.secondary">
          Or continue with email
        </Typography>
      </Divider>
    </Box>
  );
}
