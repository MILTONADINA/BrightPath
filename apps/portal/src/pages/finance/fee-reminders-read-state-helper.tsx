import { ErrorState } from '@/components/shared/ErrorState';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';

interface FeeRemindersReadStateProps {
  isLoading: boolean;
  error: unknown;
  retry: () => void;
}

export function FeeRemindersReadState({
  isLoading,
  error,
  retry,
}: FeeRemindersReadStateProps) {
  if (isLoading) {
    return <LoadingSpinner size="lg" text="Loading fee reminders..." />;
  }
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load fee reminders"
        message="Reminder rules, templates, statistics, and history could not be verified."
        retry={retry}
      />
    );
  }
  return null;
}
