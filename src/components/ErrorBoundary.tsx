import { Component, ErrorInfo, ReactNode } from "react";
import WarningIcon from "@mui/icons-material/Warning";
import Box from "@mui/material/Box";
import { Button } from "./ui/button";
import { Alert, AlertDescription, AlertTitle } from "./ui/alert";
import { prodConsole } from "@/lib/production-logger";
import { logFrontendError } from "@/lib/api/profile";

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

    // Log error to backend
    try {
      await logFrontendError({
        message: error.message,
        stack: error.stack,
        componentStack: errorInfo.componentStack || undefined,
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
        <Box sx={{ p: { md: 2 } ,  display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', p: 3 }}>
          <Alert variant="destructive" sx={{ maxWidth: { sm: 'md' } }}>
            <WarningIcon sx={{ height: { md: 20 }, width: { md: 20 } ,  height: '28px', width: '28px' }} />
            <AlertTitle sx={{ fontSize: { md: '1rem' } ,  fontSize: '1.25rem' }}>
              Something went wrong
            </AlertTitle>
            <AlertDescription sx={{ mt: { md: 1 } ,  mt: 2 }}>
              <Box component="p" sx={{ mb: { md: 2 }, fontSize: { md: '0.875rem' } ,  mb: 3, fontSize: '1.125rem' }}>
                {this.state.error?.message || "An unexpected error occurred"}
              </Box>
              <Button
                onClick={this.handleReset}
                variant="outline"
                 sx={{ minHeight: { md: '40px' }, fontSize: { md: '0.875rem' } ,  minHeight: '52px', fontSize: '1.125rem' }}
              >
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        </Box>
      );
    }

    return this.props.children;
  }
}
