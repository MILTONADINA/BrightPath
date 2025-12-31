/**
 * 403 Forbidden Page
 * Branded error page for unauthorized access with upgrade CTA
 */

import { Link, useNavigate } from "react-router-dom";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import HomeIcon from "@mui/icons-material/Home";
import LockIcon from "@mui/icons-material/Lock";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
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
    <div className="min-h-screen flex items-center justify-center p-4 bg-background">
      <Card className="max-w-2xl w-full">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="h-16 w-16 rounded-lg bg-destructive/10 flex items-center justify-center">
              <LockIcon className="h-8 w-8 text-destructive" />
            </div>
            <div>
              <CardTitle className="text-4xl">403</CardTitle>
              <CardDescription className="text-lg">
                Access denied
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <Alert variant="destructive">
            <AlertDescription>
              You don't have permission to access this page or feature.
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <p className="text-muted-foreground">
              This resource requires additional permissions or a higher plan tier.
            </p>
          </div>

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
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
              <div className="flex items-start gap-3">
                <TrendingUpIcon className="h-5 w-5 text-primary mt-0.5" />
                <div className="flex-1">
                  <h3 className="font-semibold mb-1">Unlock this feature</h3>
                  <p className="text-sm text-muted-foreground mb-3">
                    Upgrade your plan to access this feature and more.
                  </p>
                  <Button asChild size="sm">
                    <Link to="/settings/billing">
                      View Plans
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
          </FeatureGate>

          <div className="flex flex-col sm:flex-row gap-3">
            <Button onClick={() => navigate(getHomeRoute())} className="flex-1">
              <HomeIcon className="h-4 w-4 mr-2" />
              Go to Dashboard
            </Button>
            <Button onClick={() => navigate(-1)} variant="outline" className="flex-1">
              <ArrowBackIcon className="h-4 w-4 mr-2" />
              Go Back
            </Button>
          </div>

          <div className="rounded-lg bg-muted p-4 text-sm">
            <p className="font-medium mb-2">Need help?</p>
            <ul className="space-y-1 text-muted-foreground">
              <li>• Contact your administrator for access permissions</li>
              <li>• Upgrade your plan to unlock premium features</li>
              <li>• Return to your dashboard to continue working</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

