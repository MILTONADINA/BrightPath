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
          <FcGoogle style={{ marginRight: 8, height: 20, width: 20 }} />
          <Box component="span" sx={{ display: { sm: 'inline' } }}>Google</Box>
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => onSocialSignup("azure")}
          sx={{ width: '100%', height: { sm: 48 }, fontSize: { sm: '1rem' } }}
        >
          <FaMicrosoft style={{ marginRight: 8, height: 16, width: 16, color: '#00A4EF' }} />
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
          <FaFacebook
            style={{ height: 20, width: 20, color: '#1877F2' }}
            aria-hidden="true"
          />
          <Box component="span" sx={visuallyHidden}>Facebook</Box>
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => onSocialSignup("twitter")}
          aria-label="Sign up with Twitter"
          sx={{ width: '100%', height: { sm: 48 } }}
        >
          <FaXTwitter
            style={{ height: 20, width: 20 }}
            aria-hidden="true"
          />
          <Box component="span" sx={visuallyHidden}>Twitter</Box>
        </Button>
      </Box>
    </>
  );
}
