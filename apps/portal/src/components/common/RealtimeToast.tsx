import { useState, useCallback, useMemo } from 'react';
import { Snackbar, Alert, AlertColor } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { useRealtimeEvents, SsePayload } from '@/hooks/useRealtimeEvents';

interface ToastMessage {
  id: number;
  severity: AlertColor;
  text: string;
}

let nextId = 0;

/**
 * Maps durable event-feed types to user-friendly toast messages.
 */
function eventToToast(event: SsePayload): { severity: AlertColor; text: string } {
  const p = event.payload || {};
  switch (event.type) {
    case 'new_notification':
      return {
        severity: 'info',
        text: (p.title as string) || 'You have a new notification',
      };
    case 'new_message':
      return {
        severity: 'info',
        text: (p.subject as string)
          ? `New message: ${p.subject as string}`
          : 'You have a new message',
      };
    case 'attendance_update':
      return {
        severity: 'warning',
        text: (p.message as string) || 'Attendance has been updated',
      };
    case 'grade_posted':
      return {
        severity: 'success',
        text: (p.subject as string)
          ? `Grade posted: ${p.subject as string}`
          : 'A new grade has been posted',
      };
    default:
      return { severity: 'info', text: 'New update received' };
  }
}

/**
 * Renders real-time toast notifications via MUI Snackbar.
 *
 * Mount this component once inside the authenticated app shell.
 * It shares the backend cursor poller (via useRealtimeEvents) and shows
 * a Snackbar for each incoming event. Toasts auto-dismiss after 5 seconds.
 */
export function RealtimeToast() {
  // Authenticated under the BFF means a principal is adopted (cookie-only, no
  // provider session); gate on the user, never on a provider access token.
  const { user } = useAuth();
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const handleEvent = useCallback((event: SsePayload) => {
    const { severity, text } = eventToToast(event);
    setToast({ id: ++nextId, severity, text });
  }, []);

  const handlers = useMemo(
    () => ({
      new_notification: handleEvent,
      new_message: handleEvent,
      attendance_update: handleEvent,
      grade_posted: handleEvent,
    }),
    [handleEvent],
  );

  // Only connect when the user is authenticated
  useRealtimeEvents({
    handlers,
    enabled: !!user,
  });

  const handleClose = useCallback(
    (_event?: React.SyntheticEvent | Event, reason?: string) => {
      if (reason === 'clickaway') return;
      setToast(null);
    },
    [],
  );

  if (!toast) return null;

  return (
    <Snackbar
      key={toast.id}
      open
      autoHideDuration={5000}
      onClose={handleClose}
      anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      sx={{ mt: 7 }}
    >
      <Alert
        onClose={handleClose}
        severity={toast.severity}
        variant="filled"
        sx={{ width: '100%', minWidth: 280 }}
      >
        {toast.text}
      </Alert>
    </Snackbar>
  );
}
