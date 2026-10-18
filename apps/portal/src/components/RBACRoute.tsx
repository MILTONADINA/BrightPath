import { lazy, ReactNode, Suspense, useEffect, useRef } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import { useRouteRelease } from "@/hooks/useReleaseAdmission";
import { LoadingSpinner } from "./shared/LoadingSpinner";
import { toast } from "sonner";
import { logUnauthorizedAccess } from "@/lib/auth/securityAuditLogger";

// INV-AUTHZ-034: loaded only when a release guard has something to render.
const ReleaseRouteState = lazy(() => import("@/components/release/ReleaseRouteState"));

interface RBACRouteProps {
  children: ReactNode;
  path: string;
}

// Global flags to prevent multiple toasts during navigation
let lastToastTime = 0;
let hasShownToastThisSession = false;
const TOAST_COOLDOWN = 2000; // 2 seconds between toasts

/**
 * Route wrapper with strict role-based access control
 * Soft redirects unauthorized access - first redirect is silent, subsequent show toast
 */
export function RBACRoute({ children, path }: RBACRouteProps) {
  const { user, isLoading } = useAuth();
  const { canAccessRoute, getHomeRoute, isCapabilityLoading } = useCapabilities();
  const location = useLocation();
  const navigate = useNavigate();
  const hasCheckedPath = useRef<string>("");
  // INV-AUTHZ-034: `inactive` (no hooks, no request) unless this build enables
  // profile-driven navigation.
  const release = useRouteRelease(path);
  const releaseBlocked = release.kind === 'denied' || release.kind === 'error';

  useEffect(() => {
    // A release denial is shown in place; it is never a role redirect or toast.
    if (releaseBlocked) return;
    // Only check once per path after loading complete
    if (!isLoading && !isCapabilityLoading && user && hasCheckedPath.current !== path) {
      hasCheckedPath.current = path;

      if (!canAccessRoute(path)) {
        const now = Date.now();
        const homeRoute = getHomeRoute();

        // Log unauthorized access attempt
        if (user.id) {
          const reportLogFailure = (error: unknown) => {
            // Silently handle logging errors
            import("@/lib/production-logger")
              .then(({ prodConsole }) => {
                prodConsole.error(
                  "[RBACRoute] Failed to log unauthorized access:",
                  error
                );
              })
              .catch(() => {});
          };
          try {
            Promise.resolve(logUnauthorizedAccess(user.id, path, "access")).catch(reportLogFailure);
          } catch (error) {
            reportLogFailure(error);
          }
        }

        // First redirect in session is silent, subsequent ones show toast
        if (hasShownToastThisSession && now - lastToastTime > TOAST_COOLDOWN) {
          // Show toast for subsequent violations
          lastToastTime = now;
          try {
            toast.info("You don't have access to that page", {
              description: "Redirecting to your dashboard",
            });
          } catch {
            // Silently handle toast errors
          }
        } else if (!hasShownToastThisSession) {
          // First violation: silent redirect, just mark that we've redirected
          hasShownToastThisSession = true;
          lastToastTime = now;
        }

        try {
          void navigate(homeRoute, { replace: true }); // navigate never rejects; sync throws handled by the surrounding try/catch
        } catch (error) {
          // Silently handle navigation errors to prevent console errors
          import("@/lib/production-logger")
            .then(({ prodConsole }) => {
              prodConsole.error("[RBACRoute] Navigation error:", error);
            })
            .catch(() => {});
        }
      }
    }
  }, [isLoading, isCapabilityLoading, user, path, canAccessRoute, getHomeRoute, navigate, releaseBlocked]);

  if (isLoading || isCapabilityLoading) {
    return (
      <LoadingSpinner
        size="lg"
        text="Checking permissions..."
        sx={{ minHeight: '100vh' }}
      />
    );
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  if (release.kind === 'denied' || release.kind === 'error') {
    return (
      <Suspense fallback={null}>
        <ReleaseRouteState release={release} withLayout={false} />
      </Suspense>
    );
  }

  // Block render if no access (prevent network calls)
  if (!canAccessRoute(path)) {
    // Show Access Denied message with redirect option
    // The useEffect should auto-redirect, but this provides fallback UI
    const homeRoute = getHomeRoute();
    return (
      <Box sx={{  bgcolor: 'background.default' ,  minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'  }}>
        <Box sx={{  display: 'flex', flexDirection: 'column', gap: 2 ,  textAlign: 'center', p: 4  }}>
          <Box sx={{ fontSize: '3.75rem' }}>🚫</Box>
          <Box component="h1" sx={{  color: 'text.primary' ,  fontSize: '1.5rem', fontWeight: 700  }}>Access Denied</Box>
          <Box component="p" sx={{  color: 'text.secondary' ,  maxWidth: '28rem'  }}>
            You don't have permission to access this page.
            Please contact your administrator if you believe this is an error.
          </Box>
          <Box
            component="button"
            onClick={() => void navigate(homeRoute, { replace: true })}
            sx={{ bgcolor: 'primary.main', color: 'primary.contrastText', transition: 'color 150ms, background-color 150ms', px: 3, py: 1, borderRadius: '6px', '&:hover': { bgcolor: 'primary.dark' }, border: 'none', cursor: 'pointer' }}
          >
            Go to Dashboard
          </Box>
        </Box>
      </Box>
    );
  }

  return <>{children}</>;
}
