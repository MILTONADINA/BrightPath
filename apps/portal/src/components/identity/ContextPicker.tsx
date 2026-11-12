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
import { IdentityOutcomeMessage } from "./IdentityOutcomeMessage";
import { IdentityStateSwitch } from "./IdentityStateSwitch";
import { IdentityLoading, IdentityOffline } from "./IdentityStates";

interface ContextPickerProps {
  state: IdentityViewState<IdentityContext[]>;
  online: boolean;
  switching: boolean;
  failure: IdentityOutcome | null;
  currentOrganizationId?: string | null;
  onSelect: (context: IdentityContext) => void;
  onRetry?: () => void;
}

const C = IDENTITY_COPY.context;

/** A readable label: the server name when sent, else a neutral label plus a short reference. */
function contextLabel(context: IdentityContext): { title: string; reference: string | null } {
  if (context.display_name && context.display_name.trim() !== "") {
    return { title: context.display_name, reference: null };
  }
  if (context.organization_id === null) return { title: C.tenantWide, reference: null };
  return { title: C.unnamedSchool, reference: context.organization_id.slice(-8) };
}

function contextKey(context: IdentityContext): string {
  return `${context.tenant_id}:${context.organization_id ?? "tenant"}`;
}

export function ContextPicker({
  state,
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
                  const { title, reference } = contextLabel(context);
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
      </Stack>
    </Paper>
  );
}
