import { ReactNode, useEffect, useRef } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import { LoadingSpinner } from "./shared/LoadingSpinner";
import { toast } from "sonner";
import { logUnauthorizedAccess } from "@/lib/auth/securityAuditLogger";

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
  const { canAccessRoute, getHomeRoute } = useCapabilities();
  const location = useLocation();
  const navigate = useNavigate();
  const hasCheckedPath = useRef<string>("");

  useEffect(() => {
    // Only check once per path after loading complete
    if (!isLoading && user && hasCheckedPath.current !== path) {
      hasCheckedPath.current = path;

      if (!canAccessRoute(path)) {
        const now = Date.now();
        const homeRoute = getHomeRoute();

        // Log unauthorized access attempt
        if (user.id) {
          try {
            logUnauthorizedAccess(user.id, path, "access");
          } catch (error) {
            // Silently handle logging errors
            import("@/lib/production-logger")
              .then(({ prodConsole }) => {
                prodConsole.error(
                  "[RBACRoute] Failed to log unauthorized access:",
                  error
                );
              })
              .catch(() =>
                console.error("[RBACRoute] Logger import failed, error:", error)
              );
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
          } catch (error) {
            // Silently handle toast errors
          }
        } else if (!hasShownToastThisSession) {
          // First violation: silent redirect, just mark that we've redirected
          hasShownToastThisSession = true;
          lastToastTime = now;
        }

        try {
          navigate(homeRoute, { replace: true });
        } catch (error) {
          // Silently handle navigation errors to prevent console errors
          import("@/lib/production-logger")
            .then(({ prodConsole }) => {
              prodConsole.error("[RBACRoute] Navigation error:", error);
            })
            .catch(() =>
              console.error("[RBACRoute] Logger import failed, error:", error)
            );
        }
      }
    }
  }, [isLoading, user, path, canAccessRoute, getHomeRoute, navigate]);

  if (isLoading) {
    return (
      <LoadingSpinner
        size="lg"
        text="Checking permissions..."
        className="min-h-screen"
      />
    );
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  // Block render if no access (prevent network calls)
  if (!canAccessRoute(path)) {
    // Show Access Denied message with redirect option
    // The useEffect should auto-redirect, but this provides fallback UI
    const homeRoute = getHomeRoute();
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background">
        <div className="text-center space-y-4 p-8">
          <div className="text-6xl">🚫</div>
          <h1 className="text-2xl font-bold text-foreground">Access Denied</h1>
          <p className="text-muted-foreground max-w-md">
            You don't have permission to access this page. 
            Please contact your administrator if you believe this is an error.
          </p>
          <button
            onClick={() => navigate(homeRoute, { replace: true })}
            className="px-6 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
          >
            Go to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
