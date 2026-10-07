import { Component, ErrorInfo, ReactNode } from 'react';
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import HomeIcon from "@mui/icons-material/Home";
import RefreshIcon from "@mui/icons-material/Refresh";
import WarningIcon from "@mui/icons-material/Warning";
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { prodConsole } from '@/lib/production-logger';
import { isTelemetryPermitted } from '@/lib/telemetry/telemetry-gate';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

class ErrorBoundaryComponent extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
      errorInfo: null,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    prodConsole.error("!!! [ErrorBoundary] CRITICAL ERROR CAUGHT !!!", error.message);
    prodConsole.error("!!! [ErrorBoundary] STACK:", error.stack);
    prodConsole.error("[ErrorBoundary] CAUGHT ERROR:", error);
    prodConsole.error('ErrorBoundary caught an error:', error);

    this.setState({
      error,
      errorInfo,
    });

    // Log error to monitoring service if available
    if (window.location.hostname !== 'localhost') {
      this.logErrorToService(error, errorInfo);
    }
  }

  logErrorToService = (error: Error, errorInfo: ErrorInfo) => {
    // INV-SEC-029: do not even load the Sentry SDK unless the telemetry gate
    // permits it; with the gate closed there is nothing to forward to.
    if (!isTelemetryPermitted('sentry')) return;
    // Forward to Sentry if initialised
    import('@/lib/monitoring/sentry')
      .then(({ captureSentryException }) => {
        captureSentryException(error, errorInfo.componentStack);
      })
      .catch(() => {
        // Sentry not available — fall back to console logging
        prodConsole.error('Error logged to monitoring service:', {
          error: error.toString(),
          componentStack: errorInfo.componentStack,
          timestamp: new Date().toISOString(),
        });
      });
  };

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
    });
  };

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    // FIXED: Use window.location instead of navigate (ErrorBoundary is outside Router)
    window.location.href = '/dashboard';
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2, bgcolor: 'background.default' }}>
          <Card sx={{ maxWidth: '2xl', width: '100%' }}>
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box sx={{ height: '3rem', width: '3rem', borderRadius: 2, bgcolor: 'error.light', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <WarningIcon sx={{ height: '1.5rem', width: '1.5rem', color: 'error.main' }} />
                </Box>
                <Box>
                  <CardTitle sx={{ fontSize: '1.5rem' }}>Something went wrong</CardTitle>
                  <CardDescription>
                    An unexpected error occurred. Don't worry, your data is safe.
                  </CardDescription>
                </Box>
              </Box>
            </CardHeader>
            <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Alert variant="destructive">
                <AlertDescription>
                  <strong>Error:</strong> {this.state.error?.message || 'Unknown error'}
                </AlertDescription>
              </Alert>

              {process.env.NODE_ENV === 'development' && this.state.errorInfo && (
                <Box component="details" sx={{ fontSize: '0.875rem' }}>
                  <Box component="summary" sx={{ cursor: 'pointer', fontWeight: 500, mb: 1 }}>
                    Technical Details (Development Only)
                  </Box>
                  <Box component="pre" sx={{ p: 2, bgcolor: 'action.hover', borderRadius: 2, overflow: 'auto', fontSize: '0.75rem' }}>
                    {this.state.error?.stack}
                    {'\n\n'}
                    {this.state.errorInfo.componentStack}
                  </Box>
                </Box>
              )}

              <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5 }}>
                <Button onClick={this.handleReset} sx={{ flex: 1 }}>
                  <RefreshIcon sx={{ height: '1rem', width: '1rem', mr: 1 }} />
                  Try Again
                </Button>
                <Button onClick={this.handleReload} variant="outline" sx={{ flex: 1 }}>
                  <RefreshIcon sx={{ height: '1rem', width: '1rem', mr: 1 }} />
                  Reload Page
                </Button>
                <Button onClick={this.handleGoHome} variant="secondary" sx={{ flex: 1 }}>
                  <HomeIcon sx={{ height: '1rem', width: '1rem', mr: 1 }} />
                  Go Home
                </Button>
              </Box>

              <Box sx={{ borderRadius: 2, bgcolor: 'action.hover', p: 2, fontSize: '0.875rem' }}>
                <Typography sx={{ fontWeight: 500, mb: 1 }}>What you can do:</Typography>
                <Box component="ul" sx={{ '& > * + *': { mt: 0.5 }, color: 'text.secondary' }}>
                  <li>Try refreshing the page</li>
                  <li>Go back to the dashboard</li>
                  <li>Clear your browser cache</li>
                  <li>Contact support if the problem persists</li>
                </Box>
              </Box>
            </CardContent>
          </Card>
        </Box>
      );
    }

    return this.props.children;
  }
}

// FIXED: Export directly without withNavigation wrapper (ErrorBoundary is outside Router context)
export const ErrorBoundary = ErrorBoundaryComponent;
