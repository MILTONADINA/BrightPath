import { Button } from "@/components/ui/button";
import { FcGoogle } from "react-icons/fc";
import { FaMicrosoft, FaFacebook, FaXTwitter } from "react-icons/fa6";
import { Box } from "@mui/material";
import { visuallyHidden } from "@mui/utils";
import {
  getEnabledOAuthProviders,
  OAUTH_PROVIDER_META,
  type OAuthProvider,
} from "@/lib/auth/oauthProviders";

interface SocialSignupButtonsProps {
  onSocialSignup: (provider: OAuthProvider) => void;
}

const ICONS: Record<OAuthProvider, JSX.Element> = {
  google: <FcGoogle />,
  azure: <FaMicrosoft />,
  facebook: <FaFacebook />,
  twitter: <FaXTwitter />,
};

/**
 * Renders sign-up buttons ONLY for OAuth providers configured for this build
 * (VITE_OAUTH_PROVIDERS). Returns null when none are configured, so the signup
 * form never shows a provider button that Supabase would reject as "not enabled".
 */
export function SocialSignupButtons({ onSocialSignup }: SocialSignupButtonsProps) {
  const providers = getEnabledOAuthProviders();
  if (providers.length === 0) return null;

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: {
          sm: providers.length > 1 ? "repeat(2, 1fr)" : "1fr",
        },
        gap: { sm: 1.5 },
      }}
    >
      {providers.map((p) => (
        <Button
          key={p}
          type="button"
          variant="outline"
          onClick={() => onSocialSignup(p)}
          aria-label={`Sign up with ${OAUTH_PROVIDER_META[p].label}`}
          sx={{ width: "100%", height: { sm: 48 }, fontSize: { sm: "1rem" } }}
        >
          <Box
            component="span"
            sx={{ mr: 1, height: 20, width: 20, display: "inline-flex" }}
            aria-hidden="true"
          >
            {ICONS[p]}
          </Box>
          <Box component="span" sx={{ display: { sm: "inline" } }}>
            {OAUTH_PROVIDER_META[p].label}
          </Box>
        </Button>
      ))}
    </Box>
  );
}
