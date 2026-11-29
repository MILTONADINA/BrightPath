/**
 * Context picker (US-21.6, FR-015, FR-007). Lists only the tenant and leaf
 * school contexts the server returned. While switching, the view is blank:
 * the caller cancels in-flight reads and clears the prior partition before the
 * new context renders, so no earlier school's data shows even transiently.
 */
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { IdentityContext } from "@/lib/api/identity/identity-api-types";
import type { IdentityOutcome } from "@/lib/api/identity/identity-error-map";
import { IDENTITY_COPY } from "./identity-copy";
import { IDENTITY_TARGET_SX, type IdentityViewState } from "./identity-state";
import { identityContextLabel } from "./identity-context-label";
import { IdentityOutcomeMessage } from "./IdentityOutcomeMessage";
import { IdentityStateSwitch } from "./IdentityStateSwitch";
import { IdentityLoading, IdentityOffline } from "./IdentityStates";

interface ContextPickerProps {
  state: IdentityViewState<IdentityContext[]>;
  /** The server listed only part of the contexts (it caps a page at 100). */
  moreContexts?: boolean;
  /** Further pages of contexts, fetched on demand ("Show more"). */
  paging?: {
    hasNextPage: boolean;
    loading: boolean;
    error: IdentityOutcome | null;
    onShowMore: () => void;
  };
  online: boolean;
  switching: boolean;
  failure: IdentityOutcome | null;
  currentOrganizationId?: string | null;
  onSelect: (context: IdentityContext) => void;
  onRetry?: () => void;
}

const C = IDENTITY_COPY.context;

function contextKey(context: IdentityContext): string {
  return `${context.tenant_id}:${context.organization_id ?? "tenant"}`;
}

export function ContextPicker({
  state,
  moreContexts = false,
  paging,
  online,
  switching,
  failure,
  currentOrganizationId,
  onSelect,
  onRetry,
}: ContextPickerProps) {
  return (
    <Paper component="section" aria-labelledby="identity-context-title" sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack spacing={2}>
        <Typography id="identity-context-title" variant="h5" component="h1">
          {C.title}
        </Typography>
        <Typography component="p">{C.intro}</Typography>
        {!online && state.kind !== "offline" ? <IdentityOffline /> : null}
        {failure ? <IdentityOutcomeMessage outcome={failure} onRetry={onRetry} /> : null}
        {switching ? (
          <IdentityLoading label={C.switching} />
        ) : (
          <IdentityStateSwitch state={state} emptyMessage={C.empty} onRetry={onRetry}>
            {(contexts) => (
              <Box component="ul" sx={{ listStyle: "none", p: 0, m: 0 }} aria-labelledby="identity-context-title">
                {contexts.map((context) => {
                  const { title, reference } = identityContextLabel(context);
                  const current =
                    currentOrganizationId !== undefined &&
                    context.organization_id === currentOrganizationId;
                  return (
                    <Box component="li" key={contextKey(context)} sx={{ mb: 1 }}>
                      <Button
                        fullWidth
                        variant={current ? "contained" : "outlined"}
                        onClick={() => onSelect(context)}
                        disabled={!online}
                        aria-current={current ? "true" : undefined}
                        sx={{ ...IDENTITY_TARGET_SX, justifyContent: "flex-start", textAlign: "start" }}
                      >
                        <Box component="span" dir="auto" sx={{ overflowWrap: "anywhere" }}>
                          {title}
                          {reference ? ` (${C.referencePrefix} ${reference})` : null}
                          {current ? ` - ${C.current}` : null}
                        </Box>
                      </Button>
                    </Box>
                  );
                })}
              </Box>
            )}
          </IdentityStateSwitch>
        )}
        {paging?.hasNextPage && !switching ? (
          <Box>
            {paging.error ? <IdentityOutcomeMessage outcome={paging.error} onRetry={paging.onShowMore} /> : null}
            <Button
              onClick={paging.onShowMore}
              disabled={!online || paging.loading}
              data-testid="identity-show-more-contexts"
              sx={IDENTITY_TARGET_SX}
            >
              {paging.loading ? C.showingMore : C.showMore}
            </Button>
          </Box>
        ) : null}
        {moreContexts && !paging?.hasNextPage && !switching ? (
          <Typography component="p" role="status" data-testid="identity-more-contexts">
            {C.more}
          </Typography>
        ) : null}
      </Stack>
    </Paper>
  );
}
