import SchoolIcon from "@mui/icons-material/School";
import CircularProgress from "@mui/material/CircularProgress";
import { CleanupTestUsers } from "@/components/admin/CleanupTestUsers";
import { FcGoogle } from "react-icons/fc";
import { FaMicrosoft, FaFacebook, FaXTwitter } from "react-icons/fa6";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import Radio from "@mui/material/Radio";
import RadioGroup from "@mui/material/RadioGroup";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormControl from "@mui/material/FormControl";
import FormLabel from "@mui/material/FormLabel";

import MenuItem from "@mui/material/MenuItem";
import Divider from "@mui/material/Divider";
import Paper from "@mui/material/Paper";
import Link from "@mui/material/Link";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { AFRICAN_COUNTRY_MAPPINGS } from "@/lib/constants/countryMappings";
import { useSchoolAdminSignup } from "./hooks/useSchoolAdminSignup";

const SCHOOL_LEVELS = [
  { value: "pre_primary", label: "Pre-Primary" },
  { value: "primary", label: "Primary" },
  { value: "secondary", label: "Secondary" },
  { value: "tertiary", label: "Tertiary/University" },
  { value: "vocational", label: "TVET/Vocational" },
  { value: "combined", label: "Combined" },
];

const COUNTRIES = Object.values(AFRICAN_COUNTRY_MAPPINGS).sort((a, b) =>
  a.name.localeCompare(b.name)
);

function SchoolAdminSignup() {
  const {
    setupType,
    setSetupType,
    formData,
    setFormData,
    isLoading,
    errors,
    handleSocialSignup,
    handleSignup,
    navigate,
  } = useSchoolAdminSignup();

  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        alignItems: "center",
        justifyContent: "center",
        p: { xs: 2, sm: 3 },
        bgcolor: "background.default",
      }}
    >
      <Box sx={{ position: "absolute", top: { xs: 8, sm: 16 }, right: { xs: 8, sm: 16 } }}>
        {import.meta.env.DEV && <CleanupTestUsers />}
      </Box>

      <Paper
        elevation={0}
        sx={{
          width: "100%",
          maxWidth: 520,
          p: { xs: 3, sm: 4 },
          borderRadius: 3,
          border: '1px solid rgba(0,0,0,0.08)',
        }}
      >
        {/* Header */}
        <Box sx={{ textAlign: "center", mb: 3 }}>
          <SchoolIcon sx={{ fontSize: 48, color: "text.primary", mb: 1 }} />
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
            Welcome to BrightPath
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Set up your school in 2 minutes
          </Typography>
        </Box>

        <Box component="form" onSubmit={handleSignup} noValidate>
          {/* Setup Type Radio */}
          <FormControl sx={{ mb: 2.5, width: "100%" }}>
            <FormLabel sx={{ fontWeight: 600, fontSize: "0.875rem", mb: 0.5 }}>
              What are you setting up?
            </FormLabel>
            <RadioGroup
              row
              value={setupType}
              onChange={(e) =>
                setSetupType(e.target.value as "standalone" | "group")
              }
            >
              <FormControlLabel
                value="standalone"
                control={<Radio size="small" />}
                label="A single school"
                sx={{ mr: 3 }}
              />
              <FormControlLabel
                value="group"
                control={<Radio size="small" />}
                label="A group of schools"
              />
            </RadioGroup>
          </FormControl>

          {/* Full Name */}
          <TextField
            id="fullName"
            label="Full Name"
            placeholder="John Kamau"
            value={formData.fullName}
            onChange={(e) =>
              setFormData({ ...formData, fullName: e.target.value })
            }
            error={!!errors.fullName}
            helperText={errors.fullName}
            required
            fullWidth
            size="small"
            sx={{ mb: 2 }}
            inputProps={{ autoComplete: "name" }}
          />

          {/* Email */}
          <TextField
            id="email"
            label="Email"
            type="email"
            placeholder="admin@yourschool.edu"
            value={formData.email}
            onChange={(e) =>
              setFormData({ ...formData, email: e.target.value })
            }
            error={!!errors.email}
            helperText={errors.email}
            required
            fullWidth
            size="small"
            sx={{ mb: 2 }}
            inputProps={{ autoComplete: "email" }}
          />

          {/* Password with strength indicator */}
          <Box sx={{ mb: 2 }}>
            <PasswordInput
              id="password"
              label="Password"
              value={formData.password}
              onChange={(value) =>
                setFormData({ ...formData, password: value })
              }
              placeholder="Min 12 chars, upper, lower, digit, special"
              required
              showStrength={true}
              error={!!errors.password}
              helperText={errors.password}
            />
          </Box>

          {/* School / Organization Name */}
          <TextField
            id="schoolName"
            label={
              setupType === "group" ? "Organization Name" : "School Name"
            }
            placeholder={
              setupType === "group"
                ? "Green Valley Education Group"
                : "Green Valley High School"
            }
            value={formData.schoolName}
            onChange={(e) =>
              setFormData({ ...formData, schoolName: e.target.value })
            }
            error={!!errors.schoolName}
            helperText={errors.schoolName}
            required
            fullWidth
            size="small"
            sx={{ mb: 2 }}
          />

          {/* Country + School Level row */}
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
              gap: 2,
              mb: 3,
            }}
          >
            <TextField
              id="country"
              label="Country"
              select
              value={formData.country}
              onChange={(e) =>
                setFormData({ ...formData, country: e.target.value })
              }
              error={!!errors.country}
              helperText={errors.country}
              required
              fullWidth
              size="small"
              SelectProps={{ MenuProps: { PaperProps: { sx: { maxHeight: 300 } } } }}
            >
              <MenuItem value="" disabled>
                Select country
              </MenuItem>
              {COUNTRIES.map((c) => (
                <MenuItem key={c.code} value={c.code}>
                  {c.name}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              id="schoolLevel"
              label="School Level"
              select
              value={formData.schoolLevel}
              onChange={(e) =>
                setFormData({ ...formData, schoolLevel: e.target.value })
              }
              error={!!errors.schoolLevel}
              helperText={errors.schoolLevel}
              required
              fullWidth
              size="small"
            >
              <MenuItem value="" disabled>
                Select level
              </MenuItem>
              {SCHOOL_LEVELS.map((level) => (
                <MenuItem key={level.value} value={level.value}>
                  {level.label}
                </MenuItem>
              ))}
            </TextField>
          </Box>

          {/* Submit Button */}
          <Button
            type="submit"
            variant="contained"
            fullWidth
            disabled={isLoading}
            sx={{
              height: 48,
              fontSize: "1rem",
              fontWeight: 600,
              textTransform: "none",
              mb: 2.5,
            }}
          >
            {isLoading ? (
              <>
                <CircularProgress size={20} sx={{ mr: 1, color: "inherit" }} />
                Creating your school...
              </>
            ) : (
              "Create My School"
            )}
          </Button>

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

          {/* Sign in link */}
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ textAlign: "center" }}
          >
            Already have an account?{" "}
            <Link
              component="button"
              type="button"
              variant="body2"
              onClick={() => navigate("/auth")}
              sx={{ fontWeight: 600 }}
            >
              Sign in
            </Link>
          </Typography>

          {/* Terms */}
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ textAlign: "center", display: "block", mt: 1.5 }}
          >
            By creating an account, you agree to our Terms of Service
          </Typography>
        </Box>
      </Paper>
    </Box>
  );
}

export default SchoolAdminSignup;
