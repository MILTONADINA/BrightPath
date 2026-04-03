import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import SchoolIcon from "@mui/icons-material/School";
import MailOutlineIcon from "@mui/icons-material/MailOutline";
import LoginIcon from "@mui/icons-material/Login";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const Index = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // If user is already authenticated, send them to auth page which handles role-based redirect
  useEffect(() => {
    if (user) {
      navigate("/auth", { replace: true });
    }
  }, [user, navigate]);

  return (
    <Box
      sx={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: "background.default",
        p: { xs: 2, sm: 3 },
      }}
    >
      {/* Logo and title */}
      <Box sx={{ textAlign: "center", mb: { xs: 4, sm: 5 } }}>
        <Box
          sx={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            height: 56,
            width: 56,
            borderRadius: "12px",
            bgcolor: "text.primary",
            mb: 2,
          }}
        >
          <SchoolIcon sx={{ height: 32, width: 32, color: "background.default" }} />
        </Box>
        <Typography
          variant="h4"
          component="h1"
          sx={{ fontWeight: 700, mb: 1 }}
        >
          BrightPath
        </Typography>
        <Typography
          sx={{ color: "text.secondary", fontSize: "1rem", maxWidth: 400, mx: "auto" }}
        >
          School management platform for Africa.
          Admin portal for setup, billing, and reports.
        </Typography>
      </Box>

      {/* CTA cards */}
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          gap: 2,
          width: "100%",
          maxWidth: 440,
        }}
      >
        {/* Primary: School Admin Signup */}
        <Card
          sx={{
            cursor: "pointer",
            transition: "box-shadow 150ms, border-color 150ms",
            border: "2px solid",
            borderColor: "primary.main",
            "&:hover": { boxShadow: 6 },
          }}
          onClick={() => navigate("/school-admin/signup")}
        >
          <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: 48,
                  width: 48,
                  borderRadius: "10px",
                  bgcolor: "primary.main",
                  flexShrink: 0,
                }}
              >
                <SchoolIcon sx={{ color: "primary.contrastText", height: 24, width: 24 }} />
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box
                  component="h2"
                  sx={{ fontWeight: 600, fontSize: "1rem", mb: 0.25 }}
                >
                  I'm a School Admin
                </Box>
                <Box
                  component="p"
                  sx={{ fontSize: "0.875rem", color: "text.secondary" }}
                >
                  Set up my school on BrightPath
                </Box>
              </Box>
              <ArrowForwardIcon sx={{ color: "primary.main", flexShrink: 0 }} />
            </Box>
          </CardContent>
        </Card>

        {/* Secondary: Accept Invitation */}
        <Card
          sx={{
            cursor: "pointer",
            transition: "box-shadow 150ms, border-color 150ms",
            border: "1px solid",
            borderColor: "divider",
            "&:hover": { boxShadow: 4, borderColor: "text.secondary" },
          }}
          onClick={() => navigate("/accept-invitation")}
        >
          <CardContent sx={{ p: { xs: 2.5, sm: 3 } }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  height: 48,
                  width: 48,
                  borderRadius: "10px",
                  bgcolor: "action.hover",
                  flexShrink: 0,
                }}
              >
                <MailOutlineIcon sx={{ color: "text.primary", height: 24, width: 24 }} />
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box
                  component="h2"
                  sx={{ fontWeight: 600, fontSize: "1rem", mb: 0.25 }}
                >
                  I Have an Invitation
                </Box>
                <Box
                  component="p"
                  sx={{ fontSize: "0.875rem", color: "text.secondary" }}
                >
                  Activate my staff, teacher, or parent account
                </Box>
              </Box>
              <ArrowForwardIcon sx={{ color: "text.secondary", flexShrink: 0 }} />
            </Box>
          </CardContent>
        </Card>

        {/* Tertiary: Sign In */}
        <Button
          variant="outline"
          sx={{
            width: "100%",
            minHeight: "48px",
            fontSize: "0.9375rem",
            justifyContent: "center",
            gap: 1,
          }}
          onClick={() => navigate("/auth")}
        >
          <LoginIcon sx={{ height: 20, width: 20 }} />
          Already have an account? Sign In
        </Button>
      </Box>

      {/* Footer link to marketing site */}
      <Box sx={{ mt: { xs: 5, sm: 6 }, textAlign: "center" }}>
        <Box
          component="p"
          sx={{ fontSize: "0.8125rem", color: "text.disabled", mb: 1 }}
        >
          Looking for pricing, features, or demos?
        </Box>
        <Button
          variant="link"
          sx={{
            fontSize: "0.8125rem",
            color: "text.secondary",
            p: 0,
            height: "auto",
            minHeight: "36px",
            gap: 0.5,
          }}
          onClick={() => window.open("https://brightpath.school", "_blank")}
        >
          Visit brightpath.school
          <OpenInNewIcon sx={{ height: 14, width: 14 }} />
        </Button>
      </Box>
    </Box>
  );
};

export default Index;
