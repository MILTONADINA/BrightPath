/**
 * Capability-driven principal navigation (FEATURE-30 FR-018). Each action is
 * shown only when the server allows its operation now; a revoked entitlement
 * removes the action, and `RequireOperation` also refuses the direct URL or
 * deep link. Hiding is never the only control: the server denies the request
 * itself, so this component only mirrors the server decision.
 */
import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link as RouterLink } from "react-router-dom";
import Alert from "@mui/material/Alert";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import Skeleton from "@mui/material/Skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { type AccessDecision, checkOperations } from "./accessCapabilities";

export interface EntitledAction {
  label: string;
  to: string;
  operationId: string;
}

/** Keeps only actions the server allowed; a missing decision is a denial. */
export function filterEntitledActions(
  actions: readonly EntitledAction[],
  decisions: Record<string, AccessDecision | undefined>,
): EntitledAction[] {
  return actions.filter((a) => decisions[a.operationId]?.allowed === true);
}

function useOperationDecisions(operationIds: readonly string[]) {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  return useQuery({
    queryKey: ["access-decisions", organizationId, [...operationIds].sort().join(",")],
    queryFn: () => checkOperations(operationIds, organizationId),
    // Re-ask the server on every mount and focus: a cached allow must not outlive a revocation.
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

export function RevokedEntitlementNavigation({ actions }: { actions: readonly EntitledAction[] }) {
  const { data, isLoading } = useOperationDecisions(actions.map((a) => a.operationId));
  if (isLoading) return <Skeleton variant="rectangular" height={96} aria-label="Loading actions" />;
  const visible = filterEntitledActions(actions, data ?? {});
  if (visible.length === 0) {
    return <Alert severity="info">No actions are available to you here.</Alert>;
  }
  return (
    <List aria-label="Available actions">
      {visible.map((a) => (
        <ListItemButton key={a.to} component={RouterLink} to={a.to}>
          <ListItemText primary={a.label} />
        </ListItemButton>
      ))}
    </List>
  );
}

/** Route wrapper: a direct URL or deep link renders only when the server allows the operation. */
export function RequireOperation({ operationId, children }: { operationId: string; children: ReactNode }) {
  const { data, isLoading } = useOperationDecisions([operationId]);
  if (isLoading) return <Skeleton variant="rectangular" height={160} aria-label="Checking access" />;
  if (data?.[operationId]?.allowed !== true) {
    return <Alert severity="warning">This page is not available to you.</Alert>;
  }
  return <>{children}</>;
}

export default RevokedEntitlementNavigation;
