import { getAuthenticatedUserId } from "@/lib/api/authenticated-user";
import { backendApi } from "@/lib/api/backendApi";
import { prodConsole } from "@/lib/production-logger";
import { logLoginSuccess } from "@/lib/auth/securityAuditLogger";

/**
 * Records a successful password login through the JWT-derived backend route.
 * User lookup is needed only for the legacy fallback and must not gate the
 * canonical audit write. The id comes from the BFF principal (FR-011); the
 * browser makes no provider call.
 */
export async function recordSuccessfulLogin(): Promise<void> {
  // getAuthenticatedUserId never throws; null means no live portal session.
  const userId = (await getAuthenticatedUserId()) ?? undefined;

  try {
    await backendApi.post("/auth/session/login");
  } catch (recordError) {
    prodConsole.debug("Login audit record skipped", recordError);
    if (!userId) return;
    try {
      await logLoginSuccess(userId);
    } catch (fallbackError) {
      prodConsole.debug("Legacy login audit record skipped", fallbackError);
    }
  }
}
