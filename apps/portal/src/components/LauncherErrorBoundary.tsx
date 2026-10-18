import { Component, type ErrorInfo, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { isTelemetryPermitted } from '@/lib/telemetry/telemetry-gate';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * Minimal protection for the public launcher. The richer authenticated error
 * boundary stays in the lazy application bundle so its UI dependencies do not
 * delay the launcher's first interaction.
 */
export class LauncherErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    if (
      import.meta.env.VITE_SENTRY_DSN &&
      isTelemetryPermitted('sentry') &&
      window.location.hostname !== 'localhost'
    ) {
      void import('@/lib/monitoring/sentry')
        .then(({ captureSentryException }) => {
          captureSentryException(error, errorInfo.componentStack);
        })
        .catch(() => undefined);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <Box
          role="alert"
          sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 3 }}
        >
          <Box sx={{ maxWidth: 420, textAlign: 'center' }}>
            <Typography component="h1" variant="h5" sx={{ mb: 1 }}>
              BrightPath could not load
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              Reload the page to try again. Your saved data is safe.
            </Typography>
            <Button variant="contained" onClick={() => window.location.reload()}>
              Reload page
            </Button>
          </Box>
        </Box>
      );
    }

    return this.props.children;
  }
}
