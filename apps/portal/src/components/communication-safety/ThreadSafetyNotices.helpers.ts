/** True when the backend marks the message as retracted by its sender. */
export function isRetracted(message: unknown): boolean {
  if (typeof message !== 'object' || message === null) return false;
  const m = message as { state?: unknown; retracted_at?: unknown; is_retracted?: unknown };
  return m.state === 'retracted' || m.is_retracted === true || typeof m.retracted_at === 'string';
}
