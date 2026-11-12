import { useEffect, useRef } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import type { LmsQuizApiError } from '@/lib/api/lms/lms-quiz.fetch';

interface QuizErrorAlertProps {
  error: LmsQuizApiError | null;
}

/**
 * Announced (role=alert) and focused error, naming the failing path when the
 * backend reports one. A denied answer shows a neutral message so the UI never
 * reveals whether the protected item exists.
 */
export default function QuizErrorAlert({ error }: QuizErrorAlertProps) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (error) ref.current?.focus();
  }, [error]);
  if (!error) return null;
  return (
    <Alert ref={ref} severity="error" role="alert" tabIndex={-1} sx={{ outline: 'none' }}>
      <AlertTitle>{error.denied ? 'Not available' : `Error: ${error.code}`}</AlertTitle>
      {error.message}
      {!error.denied && error.path && (
        <div>
          Failing field: <strong>{error.path}</strong>
          {error.reason ? ` (${error.reason})` : ''}
        </div>
      )}
    </Alert>
  );
}
