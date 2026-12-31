/** The server refused the read: the server decides, never a role. */
export function isRefusal(error: unknown): boolean {
  return (error as { response?: { status?: number } } | null)?.response?.status === 403;
}
