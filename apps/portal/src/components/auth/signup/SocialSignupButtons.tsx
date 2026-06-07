import { Button } from "@/components/ui/button";
import { FcGoogle } from "react-icons/fc";
import { FaMicrosoft, FaFacebook, FaXTwitter } from "react-icons/fa6";
import { Box } from "@mui/material";
import { visuallyHidden } from "@mui/utils";

interface SocialSignupButtonsProps {
  onSocialSignup: (provider: "google" | "azure" | "facebook" | "twitter") => void;
}

export function SocialSignupButtons({ onSocialSignup }: SocialSignupButtonsProps) {
  return (
    <>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: { sm: 1.5 } }}>
        <Button
          type="button"
          variant="outline"
          onClick={() => onSocialSignup("google")}
          sx={{ width: '100%', height: { sm: 48 }, fontSize: { sm: '1rem' } }}
        >
          <Box component="span" sx={{ mr: 1, height: 20, width: 20, display: 'inline-flex' }}><FcGoogle /></Box>
          <Box component="span" sx={{ display: { sm: 'inline' } }}>Google</Box>
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => onSocialSignup("azure")}
          sx={{ width: '100%', height: { sm: 48 }, fontSize: { sm: '1rem' } }}
        >
          <Box component="span" sx={{ mr: 1, height: 16, width: 16, display: 'inline-flex', color: 'text.primary' }}><FaMicrosoft /></Box>
          <Box component="span" sx={{ display: { sm: 'inline' } }}>Microsoft</Box>
        </Button>
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: { sm: 1.5 } }}>
        <Button
          type="button"
          variant="outline"
          onClick={() => onSocialSignup("facebook")}
          sx={{ width: '100%', height: { sm: 48 } }}
          aria-label="Sign up with Facebook"
        >
          <Box component="span" sx={{ height: 20, width: 20, display: 'inline-flex', color: 'text.primary' }} aria-hidden="true">
            <FaFacebook />
          </Box>
          <Box component="span" sx={visuallyHidden}>Facebook</Box>
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => onSocialSignup("twitter")}
          aria-label="Sign up with Twitter"
          sx={{ width: '100%', height: { sm: 48 } }}
        >
          <Box component="span" sx={{ height: 20, width: 20, display: 'inline-flex' }} aria-hidden="true">
            <FaXTwitter />
          </Box>
          <Box component="span" sx={visuallyHidden}>Twitter</Box>
        </Button>
      </Box>
    </>
  );
}
