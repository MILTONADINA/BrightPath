/**
 * /identity/contexts (US-21.6, FR-015, FR-007). Switching cancels in-flight
 * reads and blanks the view, revalidates the choice at the server, then clears
 * the whole prior React Query partition before anything renders again, so no
 * earlier school's data shows even transiently. The selection is held in
 * memory only (no storage).
 */
import { useState } from "react";
import Box from "@mui/material/Box";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { selectIdentityContext } from "@/lib/api/identity/identity-api";
import type { IdentityContext } from "@/lib/api/identity/identity-api-types";
import { mapIdentityError, type IdentityOutcome } from "@/lib/api/identity/identity-error-map";
import { ContextPicker } from "@/components/identity/ContextPicker";
import { useIdentityIntent } from "@/components/identity/identity-state";
import { useIdentityContexts } from "./useIdentityContexts";

export default function IdentityContextsPage() {
  const online = useOnlineStatus();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const contexts = useIdentityContexts(online);
  const intent = useIdentityIntent();
  const [switching, setSwitching] = useState(false);
  const [failure, setFailure] = useState<IdentityOutcome | null>(null);
  const [lastTarget, setLastTarget] = useState<string | null>(null);

  const select = async (context: IdentityContext) => {
    if (!online || switching) return;
    const target = context.organization_id ?? "tenant";
    if (lastTarget !== null && lastTarget !== target) intent.rotate();
    setLastTarget(target);
    setFailure(null);
    setSwitching(true);
    await queryClient.cancelQueries();
    try {
      await selectIdentityContext({
        intent_id: intent.current(),
        ...(context.organization_id ? { organization_id: context.organization_id } : {}),
      });
      intent.rotate();
      queryClient.clear();
      void navigate("/dashboard", { replace: true }); // void: router navigation does not reject unhandled
    } catch (error: unknown) {
      const outcome = mapIdentityError(error);
      if (outcome.kind !== "indeterminate") intent.rotate();
      setFailure(outcome);
      setSwitching(false);
      contexts.refetch();
    }
  };

  return (
    <Box sx={{ maxWidth: 720, mx: "auto", p: { xs: 1, sm: 3 } }}>
      <ContextPicker
        state={contexts.state}
        moreContexts={contexts.more}
        paging={{
          hasNextPage: contexts.hasNextPage,
          loading: contexts.loadingMore,
          error: contexts.moreError,
          onShowMore: contexts.showMore,
        }}
        online={online}
        switching={switching}
        failure={failure}
        onSelect={(context) => {
          void select(context);
        }}
        onRetry={contexts.refetch}
      />
    </Box>
  );
}
