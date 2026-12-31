/**
 * features/feature-21 OP-4: the one answer of `GET /users/me/profile` that means
 * "this person has no profile". A release refusal is a 404 too, with its own
 * code, so the status alone says nothing.
 */
const NO_PROFILE_CODES: ReadonlySet<unknown> = new Set(["NOT_FOUND", "RESOURCE.NOT_FOUND"]);

export function isNoProfileAnswer(status: number | undefined, body: unknown): boolean {
  const code = (body as { error?: { code?: unknown } } | null | undefined)?.error?.code;
  return status === 404 && NO_PROFILE_CODES.has(code);
}

/** The read's data, or null on the no-profile answer. Every other failure propagates. */
export async function profileOrNoProfile<T>(read: () => Promise<{ data: T }>): Promise<T | null> {
  try {
    return (await read()).data;
  } catch (error) {
    const response = (error as { response?: { status?: number; data?: unknown } }).response;
    if (isNoProfileAnswer(response?.status, response?.data)) return null;
    throw error;
  }
}
