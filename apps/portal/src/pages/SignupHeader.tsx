import SchoolIcon from "@mui/icons-material/School";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";

/** Branded header for the school-admin signup card. */
export function SignupHeader() {
  return (
    <Box sx={{ textAlign: "center", mb: 3.5 }}>
      <Box
        sx={{
          width: 56,
          height: 56,
          borderRadius: "16px",
          bgcolor: "primary.main",
          color: "primary.contrastText",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          mb: 1.75,
        }}
      >
        <SchoolIcon sx={{ fontSize: 30 }} />
      </Box>
      <Typography
        variant="h4"
        sx={{
          fontFamily: '"Fraunces", Georgia, "Times New Roman", serif',
          fontWeight: 600,
          letterSpacing: "-0.015em",
          mb: 0.5,
        }}
      >
        Welcome to BrightPath
      </Typography>
      <Typography variant="body2" color="text.secondary">
        Set up your school in 2 minutes
      </Typography>
    </Box>
  );
}
