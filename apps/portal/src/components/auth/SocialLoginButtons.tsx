/**
 * Social Login Buttons component
 * Google, Microsoft, Facebook, Twitter OAuth buttons
 * Pure MUI — no Tailwind, no custom ui/button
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
import { supabase } from "@/integrations/supabase/client";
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
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, mb: 2.5 }}>
      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
        <MuiButton
          variant="outlined"
          onClick={() => handleSocialSignup("google")}
          disabled={socialLoginLoading !== null}
          aria-label="Sign in with Google"
          sx={{ height: 44, textTransform: "none", fontWeight: 500 }}
          startIcon={
            socialLoginLoading === "google" ? (
              <CircularProgress size={18} />
            ) : (
              <Box component="span" sx={{ display: "flex", fontSize: 18 }}><FcGoogle /></Box>
            )
          }
        >
          Google
        </MuiButton>
        <MuiButton
          variant="outlined"
          onClick={() => handleSocialSignup("azure")}
          disabled={socialLoginLoading !== null}
          aria-label="Sign in with Microsoft"
          sx={{ height: 44, textTransform: "none", fontWeight: 500 }}
          startIcon={
            socialLoginLoading === "azure" ? (
              <CircularProgress size={18} sx={{ color: "#00A4EF" }} />
            ) : (
              <Box component="span" sx={{ display: "flex", fontSize: 16, color: "#00A4EF" }}><FaMicrosoft /></Box>
            )
          }
        >
          Microsoft
        </MuiButton>
      </Box>

      <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
        <MuiButton
          variant="outlined"
          onClick={() => handleSocialSignup("facebook")}
          disabled={socialLoginLoading !== null}
          aria-label="Sign in with Facebook"
          sx={{ height: 44, textTransform: "none", fontWeight: 500 }}
          startIcon={
            socialLoginLoading === "facebook" ? (
              <CircularProgress size={18} sx={{ color: "#1877F2" }} />
            ) : (
              <Box component="span" sx={{ display: "flex", fontSize: 18, color: "#1877F2" }}><FaFacebook /></Box>
            )
          }
        >
          Facebook
        </MuiButton>
        <MuiButton
          variant="outlined"
          onClick={() => handleSocialSignup("twitter")}
          disabled={socialLoginLoading !== null}
          aria-label="Sign in with X"
          sx={{ height: 44, textTransform: "none", fontWeight: 500 }}
          startIcon={
            socialLoginLoading === "twitter" ? (
              <CircularProgress size={18} />
            ) : (
              <Box component="span" sx={{ display: "flex", fontSize: 18 }}><FaXTwitter /></Box>
            )
          }
        >
          X (Twitter)
        </MuiButton>
      </Box>

      <Divider>
        <Typography variant="caption" color="text.secondary" sx={{ textTransform: "uppercase" }}>
          Or continue with email
        </Typography>
      </Divider>
    </Box>
  );
}
