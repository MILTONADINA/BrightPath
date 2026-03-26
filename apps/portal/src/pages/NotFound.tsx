/**
 * 404 Not Found Page
 * Branded error page for routes that don't exist
 */

import { Link, useNavigate, useLocation } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import HomeIcon from "@mui/icons-material/Home";
import SearchIcon from "@mui/icons-material/Search";
import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";

export default function NotFound() {
  const navigate = useNavigate();
  const _location = useLocation();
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
            <Box sx={{  bgcolor: 'grey.100' ,  height: '64px', width: '64px', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center'  }}>
              <SearchIcon sx={{  color: 'text.secondary' ,  height: '32px', width: '32px'  }} />
            </Box>
            <Box>
              <CardTitle sx={{ fontSize: '2.25rem' }}>404</CardTitle>
              <CardDescription sx={{ fontSize: '1.125rem' }}>
                Page not found
              </CardDescription>
            </Box>
          </Box>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              The page you're looking for doesn't exist or has been moved.
            </Box>
            <Box component="p" sx={{  color: 'text.secondary' ,  fontSize: '0.875rem'  }}>
              Check the URL for typos, or navigate back to your dashboard.
            </Box>
          </Box>

          <Box sx={{ flexDirection: { sm: 'row' } ,  display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Button onClick={() => navigate(getHomeRoute())} sx={{ flex: 1 }}>
              <HomeIcon sx={{  mr: 1 ,  height: '16px', width: '16px'  }} />
              Go to Dashboard
            </Button>
            <Button onClick={() => navigate(-1)} variant="outline" sx={{ flex: 1 }}>
              <ArrowBackIcon sx={{  mr: 1 ,  height: '16px', width: '16px'  }} />
              Go Back
            </Button>
            <Button asChild variant="secondary" sx={{ flex: 1 }}>
              <Link to="/">
                <HomeIcon sx={{  mr: 1 ,  height: '16px', width: '16px'  }} />
                Home
              </Link>
            </Button>
          </Box>

          <Box sx={{  bgcolor: 'grey.100' ,  borderRadius: '8px', p: 2, fontSize: '0.875rem'  }}>
            <Box component="p" sx={{ fontWeight: 500, mb: 1 }}>What you can do:</Box>
            <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, color: 'text.secondary' }}>
              <li>Check if the URL is correct</li>
              <li>Return to your dashboard</li>
              <li>Use the search or navigation menu</li>
              <li>Contact support if you believe this is an error</li>
            </Box>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
}
