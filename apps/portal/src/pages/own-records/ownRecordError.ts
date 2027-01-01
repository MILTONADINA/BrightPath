/** A refusal says the reader holds no live link; anything else can be retried. */
export function isOwnRecordRefused(error: unknown): boolean {
  const failure = error as { response?: { status?: number }; status?: number } | null;
  return (failure?.response?.status ?? failure?.status) === 403;
}
