import { FcGoogle } from "react-icons/fc";
import { FaMicrosoft, FaFacebook, FaXTwitter } from "react-icons/fa6";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import Typography from "@mui/material/Typography";
import { AFRICAN_COUNTRY_MAPPINGS } from "@/lib/constants/countryMappings";

export const SCHOOL_LEVELS = [
  { value: "pre_primary", label: "Pre-Primary" },
  { value: "primary", label: "Primary" },
  { value: "secondary", label: "Secondary" },
  { value: "tertiary", label: "Tertiary/University" },
  { value: "vocational", label: "TVET/Vocational" },
  { value: "combined", label: "Combined" },
];

export const COUNTRIES = Object.values(AFRICAN_COUNTRY_MAPPINGS).sort((a, b) =>
  a.name.localeCompare(b.name)
);

interface SignupSocialButtonsProps {
  handleSocialSignup: (provider: string) => void;
}

export function SignupSocialButtons({ handleSocialSignup }: SignupSocialButtonsProps) {
  return (
    <>
      {/* Social signup divider */}
      <Divider sx={{ mb: 2 }}>
        <Typography variant="caption" color="text.secondary">
          or sign up with
        </Typography>
      </Divider>

      {/* Social buttons */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 1.5,
          mb: 1.5,
        }}
      >
        <Button
          variant="outlined"
          onClick={() => handleSocialSignup("google")}
          startIcon={<FcGoogle />}
          sx={{
            height: 44,
            textTransform: "none",
            fontWeight: 500,
          }}
        >
          Google
        </Button>
        <Button
          variant="outlined"
          onClick={() => handleSocialSignup("azure")}
          startIcon={
            <Box component="span" sx={{ color: "text.primary", fontSize: 16, display: "flex" }}><FaMicrosoft /></Box>
          }
          sx={{
            height: 44,
            textTransform: "none",
            fontWeight: 500,
          }}
        >
          Microsoft
        </Button>
      </Box>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 1.5,
          mb: 3,
        }}
      >
        <Button
          variant="outlined"
          onClick={() => handleSocialSignup("facebook")}
          startIcon={
            <Box component="span" sx={{ color: "text.primary", fontSize: 18, display: "flex" }}><FaFacebook /></Box>
          }
          sx={{
            height: 44,
            textTransform: "none",
            fontWeight: 500,
          }}
        >
          Facebook
        </Button>
        <Button
          variant="outlined"
          onClick={() => handleSocialSignup("twitter")}
          startIcon={
            <Box component="span" sx={{ fontSize: 18, display: "flex" }}><FaXTwitter /></Box>
          }
          sx={{
            height: 44,
            textTransform: "none",
            fontWeight: 500,
          }}
        >
          X (Twitter)
        </Button>
      </Box>
    </>
  );
}
