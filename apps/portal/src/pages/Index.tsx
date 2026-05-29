import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CardActionArea from "@mui/material/CardActionArea";
import Button from "@mui/material/Button";
import Link from "@mui/material/Link";
import SchoolIcon from "@mui/icons-material/School";
import MailOutlineIcon from "@mui/icons-material/MailOutline";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";

const Index = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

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
        alignItems: "center",
        justifyContent: "center",
        bgcolor: "background.default",
        py: { xs: 4, sm: 6 },
        px: 2,
      }}
    >
      <Container maxWidth="sm" disableGutters>
        {/* Header */}
        <Box sx={{ textAlign: "center", mb: 4 }}>
          <Box
            sx={{
              width: 60,
              height: 60,
              borderRadius: "18px",
              bgcolor: "primary.main",
              color: "primary.contrastText",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              mb: 2,
            }}
          >
            <SchoolIcon sx={{ fontSize: 32 }} />
          </Box>
          <Typography
            variant="h3"
            component="h1"
            sx={{
              fontFamily: '"Fraunces", Georgia, "Times New Roman", serif',
              fontWeight: 600,
              letterSpacing: "-0.02em",
              fontSize: { xs: "2.25rem", sm: "2.5rem" },
              lineHeight: 1.1,
            }}
          >
            BrightPath
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mt: 0.75 }}>
            School Management Platform
          </Typography>
        </Box>

        {/* CTA Cards */}
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2, mb: 4 }}>
          {/* Set Up My School */}
          <Card
            variant="outlined"
            sx={{
              borderColor: "text.primary",
              borderWidth: 2,
            }}
          >
            <CardActionArea onClick={() => navigate("/school-admin/signup")} aria-label="Set up my school — create your school account">
              <CardContent sx={{ p: 2.5 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 44,
                      height: 44,
                      borderRadius: 2,
                      bgcolor: "primary.main",
                      flexShrink: 0,
                    }}
                  >
                    <SchoolIcon sx={{ color: "primary.contrastText" }} />
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600, lineHeight: 1.3 }}>
                      Set Up My School
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Create your school account
                    </Typography>
                  </Box>
                  <ArrowForwardIcon sx={{ color: "text.primary", flexShrink: 0 }} />
                </Box>
              </CardContent>
            </CardActionArea>
          </Card>

          {/* I Have an Invitation */}
          <Card variant="outlined">
            <CardActionArea onClick={() => navigate("/accept-invitation")} aria-label="I have an invitation — join your school's team">
              <CardContent sx={{ p: 2.5 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 44,
                      height: 44,
                      borderRadius: 2,
                      bgcolor: "action.hover",
                      flexShrink: 0,
                    }}
                  >
                    <MailOutlineIcon sx={{ color: "text.primary" }} />
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600, lineHeight: 1.3 }}>
                      I Have an Invitation
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Join your school's team
                    </Typography>
                  </Box>
                  <ArrowForwardIcon sx={{ color: "text.secondary", flexShrink: 0 }} />
                </Box>
              </CardContent>
            </CardActionArea>
          </Card>
        </Box>

        {/* Sign In */}
        <Box sx={{ textAlign: "center", mb: 4 }}>
          <Button
            variant="text"
            onClick={() => navigate("/auth")}
            sx={{ fontWeight: 600 }}
          >
            Already have an account? Sign In
          </Button>
        </Box>

        {/* Footer */}
        <Box sx={{ textAlign: "center" }}>
          <Link
            href="https://marketing-plum-sigma.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            variant="body2"
            color="text.secondary"
            underline="hover"
            sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}
          >
            Learn more about BrightPath
            <OpenInNewIcon sx={{ fontSize: 14 }} />
          </Link>
        </Box>
      </Container>
    </Box>
  );
};

export default Index;
