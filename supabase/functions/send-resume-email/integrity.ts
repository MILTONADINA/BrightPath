export interface SupabaseErrorLike {
  message?: string;
}

export type ResumeEmailIntegrityCode =
  | "intent_lookup_unavailable"
  | "cooldown_reservation_failed"
  | "cooldown_already_reserved"
  | "provider_rejected";

export class ResumeEmailIntegrityError extends Error {
  constructor(
    readonly code: ResumeEmailIntegrityCode,
    message: string,
  ) {
    super(message);
    this.name = "ResumeEmailIntegrityError";
  }
}

export function requireGenuineIntent<T>(
  result: { data: T | null; error: SupabaseErrorLike | null },
): T | null {
  if (result.error) {
    throw new ResumeEmailIntegrityError(
      "intent_lookup_unavailable",
      result.error.message ?? "Signup-intent lookup failed",
    );
  }
  return result.data;
}

export async function reserveResumeEmailCooldown(
  reserve: () => Promise<{
    data: Array<{ id?: string }> | null;
    error: SupabaseErrorLike | null;
  }>,
): Promise<void> {
  const result = await reserve();
  if (result.error) {
    throw new ResumeEmailIntegrityError(
      "cooldown_reservation_failed",
      result.error.message ?? "Resume-email cooldown could not be reserved",
    );
  }
  if (result.data?.length !== 1) {
    throw new ResumeEmailIntegrityError(
      "cooldown_already_reserved",
      "Another request reserved this resume-email cooldown",
    );
  }
}

export async function runReservedResumeDelivery<T>(
  reserve: () => Promise<{
    data: Array<{ id?: string }> | null;
    error: SupabaseErrorLike | null;
  }>,
  deliver: () => Promise<T>,
): Promise<T> {
  await reserveResumeEmailCooldown(reserve);
  return await deliver();
}

interface ProviderResponse {
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
}

export async function sendResumeEmailThroughProvider(
  send: () => Promise<ProviderResponse>,
): Promise<{ id?: string }> {
  const response = await send();
  if (!response.ok) {
    throw new ResumeEmailIntegrityError(
      "provider_rejected",
      `Resume-email provider returned HTTP ${response.status}`,
    );
  }

  // A 2xx response means the provider accepted the message. Do not turn a
  // malformed optional response body into a retry signal after that acceptance.
  try {
    const body = await response.json() as { id?: unknown } | null;
    return typeof body?.id === "string" ? { id: body.id } : {};
  } catch {
    return {};
  }
}
