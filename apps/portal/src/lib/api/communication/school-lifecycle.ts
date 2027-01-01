/** Shared by the school audience and quiet-hours screens (feature 09). */
export interface SchoolPage<T> {
  items: T[];
  pagination: 'LIVE_KEYSET';
  total: number;
  limit: number;
  next_cursor: string | null;
}

interface Refusal {
  response?: {
    status?: number;
    data?: { error?: { code?: string; message?: string }; message?: string };
  };
}

/** What to tell the person after a write that did not return success. */
export function writeFailureText(error: unknown): string {
  const response = (error as Refusal).response;
  const status = response?.status;
  if (!status || status === 408 || status >= 500) {
    return 'The outcome is not known: the change may have been saved. Reload the lists before trying again.';
  }
  const code = response?.data?.error?.code;
  if (code === 'RELEASE.OPERATION.DISABLED')
    return 'This is not available in your school’s release.';
  return `Refused: ${response?.data?.error?.message ?? response?.data?.message ?? code ?? status}. No change was made.`;
}

export function isReleaseDisabled(error: unknown): boolean {
  return (error as Refusal | null)?.response?.data?.error?.code === 'RELEASE.OPERATION.DISABLED';
}
