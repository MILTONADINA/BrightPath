/**
 * 404 Not Found Page
 * Branded error page for routes that don't exist
 */

import { Link, useNavigate, useLocation } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import HomeIcon from "@mui/icons-material/Home";
import SearchIcon from "@mui/icons-material/Search";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";

export default function NotFound() {
  const navigate = useNavigate();
  const location = useLocation();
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
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Card className="max-w-2xl w-full">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="h-16 w-16 rounded-lg bg-muted flex items-center justify-center">
              <SearchIcon className="h-8 w-8 text-muted-foreground" />
            </div>
            <div>
              <CardTitle className="text-4xl">404</CardTitle>
              <CardDescription className="text-lg">
                Page not found
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <p className="text-muted-foreground">
              The page you're looking for doesn't exist or has been moved.
            </p>
            <p className="text-sm text-muted-foreground">
              Check the URL for typos, or navigate back to your dashboard.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Button onClick={() => navigate(getHomeRoute())} className="flex-1">
              <HomeIcon className="h-4 w-4 mr-2" />
              Go to Dashboard
            </Button>
            <Button onClick={() => navigate(-1)} variant="outline" className="flex-1">
              <ArrowBackIcon className="h-4 w-4 mr-2" />
              Go Back
            </Button>
            <Button asChild variant="secondary" className="flex-1">
              <Link to="/">
                <HomeIcon className="h-4 w-4 mr-2" />
                Home
              </Link>
            </Button>
          </div>

          <div className="rounded-lg bg-muted p-4 text-sm">
            <p className="font-medium mb-2">What you can do:</p>
            <ul className="space-y-1 text-muted-foreground">
              <li>• Check if the URL is correct</li>
              <li>• Return to your dashboard</li>
              <li>• Use the search or navigation menu</li>
              <li>• Contact support if you believe this is an error</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
