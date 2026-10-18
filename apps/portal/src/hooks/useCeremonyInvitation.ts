import { useEffect, useState } from "react";
import type { InvitationData } from "@/lib/api/setup";
import type { CeremonyFailure } from "@/lib/auth/web-session/ceremonies";
import { getCeremonyService } from "@/lib/auth/web-session/ceremony-service";

interface CeremonyInvitationState {
  data: InvitationData | undefined;
  loading: boolean;
  error: CeremonyFailure | null;
}

const IDLE: CeremonyInvitationState = { data: undefined, loading: false, error: null };

/**
 * INV-SEC-030: the invitation preview of a web session. The token travels in a
 * POST body (never a URL path or query) and is not placed in a query-cache
 * key; the answer is the explicit allowlisted projection the backend returns.
 */
export function useCeremonyInvitation(token: string | null): CeremonyInvitationState {
  const [state, setState] = useState<CeremonyInvitationState>(IDLE);

  useEffect(() => {
    if (!token) {
      setState(IDLE);
      return;
    }
    let live = true;
    setState({ data: undefined, loading: true, error: null });
    void getCeremonyService()
      .previewInvitation(token)
      .then((result) => {
        if (!live) return;
        setState(
          result.ok
            ? {
                data: {
                  username: result.value.username,
                  display_name: result.value.displayName,
                  email: result.value.email,
                  role: result.value.role,
                  status: "pending",
                  expires_at: result.value.expiresAt,
                },
                loading: false,
                error: null,
              }
            : { data: undefined, loading: false, error: result.failure },
        );
      });
    return () => {
      live = false;
    };
  }, [token]);

  return state;
}
