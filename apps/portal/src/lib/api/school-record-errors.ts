/** Copy for the hostel and national-result screens; a failed read is never empty. */
interface FailedResponse {
  response?: { data?: { error?: { code?: unknown; message?: unknown } } };
}

export const LOAD_FAILED = 'Could not load. Try again.';
const NOT_IN_RELEASE = "This is not available in your school's release.";

const errorOf = (error: unknown) => (error as FailedResponse | null)?.response?.data?.error;

export function loadFailure(error: unknown): string {
  return errorOf(error)?.code === 'RELEASE.OPERATION.DISABLED' ? NOT_IN_RELEASE : LOAD_FAILED;
}

export function actionFailure(error: unknown): string {
  const answered = errorOf(error);
  if (answered?.code === 'RELEASE.OPERATION.DISABLED') return NOT_IN_RELEASE;
  return typeof answered?.message === 'string'
    ? answered.message
    : 'The action was not completed. Try again.';
}
