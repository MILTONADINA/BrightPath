/**
 * 403 Forbidden Page
 * Branded error page for unauthorized access with upgrade CTA
 */

import { Link, useNavigate } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import HomeIcon from "@mui/icons-material/Home";
import LockIcon from "@mui/icons-material/Lock";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import Box from "@mui/material/Box";
import { alpha } from "@mui/material/styles";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/contexts/AuthContext";
import { FeatureGate } from "@/components/ui/FeatureGate";

export default function Forbidden() {
  const navigate = useNavigate();
  const { profile, hasRole } = useAuth();

  const getHomeRoute = () => {
    if (!profile) return "/";

    // Route based on primary role using hasRole helper
    if (hasRole("admin") || hasRole("owner")) return "/dashboard";
    if (hasRole("principal")) return "/principal/dashboard";
    if (hasRole("teacher")) return "/teacher/dashboard";
    if (hasRole("parent")) return "/parent/dashboard";
    if (hasRole("student")) return "/student/dashboard";

    return "/dashboard";
  };

  return (
    <Box sx={{  bgcolor: 'background.default' ,  minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2  }}>
      <Card sx={{ maxWidth: '2xl', width: '100%' }}>
        <CardHeader>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ bgcolor: (t) => alpha(t.palette.error.main, 0.1), height: '64px', width: '64px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <LockIcon sx={{  color: 'error.main' ,  height: '32px', width: '32px'  }} />
            </Box>
            <Box>
              <CardTitle sx={{ fontSize: '2.25rem' }}>403</CardTitle>
              <CardDescription sx={{ fontSize: '1.125rem' }}>
                Access denied
              </CardDescription>
            </Box>
          </Box>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Alert variant="destructive">
            <AlertDescription>
              You don't have permission to access this page or feature.
            </AlertDescription>
          </Alert>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              This resource requires additional permissions or a higher plan tier.
            </Box>
          </Box>

          <FeatureGate
            featureKey="upgrade_prompt"
            fallback={
              <Alert>
                <AlertDescription>
                  <strong>Upgrade your plan</strong> to access this feature and unlock more capabilities for your school.
                </AlertDescription>
              </Alert>
            }
          >
            <Box sx={{ borderRadius: '8px', border: 1, borderColor: (t) => alpha(t.palette.primary.main, 0.2), bgcolor: (t) => alpha(t.palette.primary.main, 0.05), p: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                <TrendingUpIcon sx={{  color: 'primary.main' ,  height: '20px', width: '20px', mt: 0.25  }} />
                <Box sx={{ flex: 1 }}>
                  <Box component="h3" sx={{ fontWeight: 600, mb: 0.5 }}>Unlock this feature</Box>
                  <Box component="p" sx={{  color: 'text.secondary' ,  fontSize: '0.875rem', mb: 1.5  }}>
                    Upgrade your plan to access this feature and more.
                  </Box>
                  <Button asChild size="sm">
                    <Link to="/settings/billing">
                      View Plans
                    </Link>
                  </Button>
                </Box>
              </Box>
            </Box>
          </FeatureGate>

          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5 }}>
            <Button onClick={() => void navigate(getHomeRoute())} sx={{ flex: 1 }}>
              <HomeIcon sx={{  mr: 1 ,  height: '16px', width: '16px'  }} />
              Go to Dashboard
            </Button>
            <Button onClick={() => void navigate(-1)} variant="outline" sx={{ flex: 1 }}>
              <ArrowBackIcon sx={{  mr: 1 ,  height: '16px', width: '16px'  }} />
              Go Back
            </Button>
          </Box>

          <Box sx={{  bgcolor: 'grey.100' ,  borderRadius: '8px', p: 2, fontSize: '0.875rem'  }}>
            <Box component="p" sx={{ fontWeight: 500, mb: 1 }}>Need help?</Box>
            <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, color: 'text.secondary' }}>
              <li>Contact your administrator for access permissions</li>
              <li>Upgrade your plan to unlock premium features</li>
              <li>Return to your dashboard to continue working</li>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
