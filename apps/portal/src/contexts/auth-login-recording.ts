import { getPortalAuthUser } from "@/lib/bff/web-session/principal-identity"; // FR-005
import { backendApi } from "@/lib/api/backendApi";
import { prodConsole } from "@/lib/production-logger";
import { logLoginSuccess } from "@/lib/auth/securityAuditLogger";

/**
 * Records a successful password login through the JWT-derived backend route.
 * User lookup is needed only for the legacy fallback and must not gate the
 * canonical audit write when Supabase Auth is temporarily unreachable.
 */
export async function recordSuccessfulLogin(): Promise<void> {
  let userId: string | undefined;
  try {
    const { user, error } = await getPortalAuthUser();
    if (error) {
      prodConsole.debug("Post-login user lookup failed", error);
    } else {
      userId = user?.id;
    }
  } catch (error) {
    prodConsole.debug("Post-login user lookup failed", error);
  }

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
