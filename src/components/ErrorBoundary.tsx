import { Component, ErrorInfo, ReactNode } from "react";
import WarningIcon from "@mui/icons-material/Warning";
import { Button } from "./ui/button";
import { Alert, AlertDescription, AlertTitle } from "./ui/alert";
import { prodConsole } from "@/lib/production-logger";
import { supabase } from "@/integrations/supabase/client";
import { getCurrentUser } from "@/lib/services/authService";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public async componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    prodConsole.error("ErrorBoundary caught an error:", { error, errorInfo });

    // Use logger for consistent error handling with database logging
    try {
      const { logger } = await import("@/lib/logger");
      const user = await getCurrentUser();
      const { data: profile } = user?.id
        ? await supabase
            .from("profiles")
            .select("tenant_id")
            .eq("id", user.id)
            .maybeSingle()
        : { data: null };

      logger.error("React Error Boundary caught error", error, {
        componentStack: errorInfo.componentStack,
        userId: user?.id,
        tenantId: profile?.tenant_id ?? undefined,
      });
    } catch (logError) {
      prodConsole.error("Failed to log error:", logError);
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="flex items-center justify-center min-h-screen p-6 sm:p-5 md:p-4">
          <Alert variant="destructive" className="max-w-lg sm:max-w-md">
            <WarningIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5" />
            <AlertTitle className="text-xl sm:text-lg md:text-base">
              Something went wrong
            </AlertTitle>
            <AlertDescription className="mt-4 sm:mt-3 md:mt-2">
              <p className="mb-6 sm:mb-5 md:mb-4 text-lg sm:text-base md:text-sm">
                {this.state.error?.message || "An unexpected error occurred"}
              </p>
              <Button
                onClick={this.handleReset}
                variant="outline"
                className="min-h-[52px] sm:min-h-[48px] md:min-h-[40px] text-lg sm:text-base md:text-sm touch-manipulation"
              >
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        </div>
      );
    }

    return this.props.children;
  }
}
