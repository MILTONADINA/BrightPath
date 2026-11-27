import { createContext, isValidElement, useContext, useMemo, type ReactElement, type ReactNode } from "react";
import { Stack } from "@mui/material";
import { useAuth } from "@/contexts/AuthContext";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import {
  mayPersistLocally,
  PORTAL_CUSTODY_APPROVALS,
  type DraftScope,
  type PortalCustodyApproval,
} from "@/lib/offline/portal-offline-custody";
import { LocalDraftChip } from "./LocalDraftChip";
import { OfflineSubmitGuard, type OfflineSubmitGuardRenderProps } from "./OfflineSubmitGuard";
import { useCustodyDraft, type CustodyDraftSubmitAction, type UseCustodyDraftResult } from "./useCustodyDraft";

/**
 * Offline boundary for a portal workflow form (feature 27 FR-006, FR-007,
 * US-27.2, Screen Requirements; BP-PORTAL-OFFLINE-BOUNDARY-001).
 *
 * - Binds the DraftScope (principal, tenant, leaf organization_id, workflow)
 *   from the signed-in auth context. Without a full binding nothing is read
 *   or kept on the device.
 * - Renders the "Saved on this device only" chip only when mayPersistLocally()
 *   approves the (workflow, data class) pair. Release 1 approves nothing
 *   (O-27-2: PORTAL_CUSTODY_APPROVALS is empty), so this is deny-by-default and
 *   renders no chip and no notice.
 * - Guards the submit control: while offline it is disabled with an
 *   accessible explanation and nothing is queued or saved. On reconnect it is
 *   simply enabled again; submitting is a new online action through the
 *   form's own backendApi mutation. Nothing is ever auto-submitted.
 *
 * Children are either the submit element (guarded directly) or a render
 * function. With `guard={false}` the boundary renders its children as given
 * and a GuardedSubmitButton inside them does the guarding from context.
 */

export interface OfflineFormBoundaryRenderProps extends OfflineSubmitGuardRenderProps {
  readonly online: boolean;
  /** The approved-draft handle; `allowed` is false for every V1 workflow. */
  readonly draft: UseCustodyDraftResult;
}

export interface OfflineFormBoundaryProps {
  /** Stable workflow id, for example "students.create". */
  readonly workflowId: string;
  /** Data class the form holds, for example "learner_record". */
  readonly dataClass: string;
  readonly children?:
    | ReactElement<{ disabled?: boolean; "aria-describedby"?: string }>
    | ((props: OfflineFormBoundaryRenderProps) => ReactNode)
    | ReactNode;
  /** When false, children are rendered unguarded; a nested GuardedSubmitButton guards instead. */
  readonly guard?: boolean;
  /** Keeps the submit disabled for the caller's own reasons (validation, pending request). */
  readonly disabled?: boolean;
  /** Online BFF action for the chip's Submit; required for an approved draft to be submittable. */
  readonly onSubmitDraft?: CustodyDraftSubmitAction;
  /** Test/profile override; defaults to the release-1 (empty) approvals. */
  readonly approvals?: readonly PortalCustodyApproval[];
  /** Overrides the browser connectivity reading (tests). */
  readonly online?: boolean;
}

type GuardableProps = { disabled?: boolean; "aria-describedby"?: string };

interface BoundaryContextValue {
  readonly online: boolean;
  readonly workflowId: string;
}

const OfflineFormBoundaryContext = createContext<BoundaryContextValue | null>(null);

/** Boundary state for GuardedSubmitButton; null outside a boundary. */
export function useOfflineFormBoundary(): BoundaryContextValue | null {
  return useContext(OfflineFormBoundaryContext);
}

/** DraftScope from the signed-in principal, tenant and leaf school; null when any is missing. */
export function useBoundDraftScope(workflowId: string): DraftScope | null {
  // useAuth always calls useContext before it throws outside a provider, so
  // the hook order is stable. Outside a provider the scope is unbound and
  // nothing is read or kept (deny by default).
  let principalId: string | null = null;
  let tenantId: string | null = null;
  let organizationId: string | null = null;
  try {
    const auth = useAuth();
    principalId = auth.user?.id ?? null;
    tenantId = auth.getCurrentTenantId() ?? null;
    organizationId = auth.getCurrentOrganizationId() ?? null;
  } catch {
    principalId = null;
    tenantId = null;
    organizationId = null;
  }
  return useMemo(
    () =>
      principalId && tenantId && organizationId && workflowId
        ? { principalId, tenantId, organizationId, workflowId }
        : null,
    [principalId, tenantId, organizationId, workflowId],
  );
}

const NO_OP_SUBMIT: CustodyDraftSubmitAction = async () => {
  throw new Error("No online submit action is bound to this draft");
};

export function OfflineFormBoundary({
  workflowId,
  dataClass,
  children,
  disabled = false,
  onSubmitDraft,
  approvals = PORTAL_CUSTODY_APPROVALS,
  online,
  guard = true,
}: OfflineFormBoundaryProps) {
  const browserOnline = useOnlineStatus();
  const isOnline = online ?? browserOnline;
  const scope = useBoundDraftScope(workflowId);
  const draft = useCustodyDraft(scope, dataClass, { approvals });
  const approved = scope !== null && mayPersistLocally(workflowId, dataClass, approvals);
  const context = useMemo(() => ({ online: isOnline, workflowId }), [isOnline, workflowId]);

  let control: ReactNode = null;
  if (!guard) {
    control =
      typeof children === "function"
        ? children({ disabled: !isOnline || disabled, describedBy: undefined, online: isOnline, draft })
        : children;
  } else if (typeof children === "function") {
    control = (
      <OfflineSubmitGuard online={isOnline} disabled={disabled}>
        {(guard) => children({ ...guard, online: isOnline, draft })}
      </OfflineSubmitGuard>
    );
  } else if (isValidElement<GuardableProps>(children)) {
    control = (
      <OfflineSubmitGuard online={isOnline} disabled={disabled}>
        {children}
      </OfflineSubmitGuard>
    );
  }

  return (
    <OfflineFormBoundaryContext.Provider value={context}>
      <Stack spacing={1} data-testid="offline-form-boundary" data-workflow-id={workflowId} sx={{ alignItems: "flex-start" }}>
        {approved && (
          <LocalDraftChip
            status={draft.status}
            online={isOnline}
            submitting={draft.submitting}
            onDiscard={draft.discard}
            onSubmit={() => draft.submit(onSubmitDraft ?? NO_OP_SUBMIT)}
          />
        )}
        {control}
      </Stack>
    </OfflineFormBoundaryContext.Provider>
  );
}
