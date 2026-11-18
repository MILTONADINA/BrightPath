/**
 * /identity/invitations (US-21.2, FR-007). Thin page: the school picker lists
 * only server-authorized leaf schools from GET /identity/contexts; the access
 * picker lists only server-returned ceiling options. No endpoint returns the
 * inviter's ceiling yet, so the list is empty and sending stays disabled
 * (deny by default; FR-007 open question).
 */
import Box from "@mui/material/Box";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { IdentityTenantFormatProvider } from "@/components/identity/identity-format";
import { identityContextText } from "@/components/identity/identity-context-label";
import type { IdentityViewState } from "@/components/identity/identity-state";
import {
  InviteStaffForm,
  type InviteOption,
  type InviteStaffData,
} from "@/components/identity/InviteStaffForm";
import { useIdentityContexts } from "./useIdentityContexts";
import { useInviteStaff } from "./useInviteStaff";

/** Server-returned ceiling options; none are returned today. */
const SERVER_CEILING_OPTIONS: InviteOption[] = [];

export default function IdentityInvitationsPage() {
  const online = useOnlineStatus();
  const contexts = useIdentityContexts(online);
  const invite = useInviteStaff();

  const state: IdentityViewState<InviteStaffData> =
    contexts.state.kind === "ready"
      ? {
          kind: "ready",
          data: {
            schools: contexts.state.data
              .filter((context) => context.organization_id !== null)
              .map((context) => ({
                value: context.organization_id as string,
                label: identityContextText(context),
              })),
            ceilingOptions: SERVER_CEILING_OPTIONS,
          },
        }
      : contexts.state;

  return (
    <IdentityTenantFormatProvider>
      <Box sx={{ maxWidth: 720, mx: "auto", p: { xs: 1, sm: 3 } }}>
        <InviteStaffForm
          state={state}
          online={online}
          submitting={invite.submitting}
          result={invite.result}
          onSubmit={invite.submit}
          onRevoke={invite.revoke}
          onRetryLoad={contexts.refetch}
        />
      </Box>
    </IdentityTenantFormatProvider>
  );
}
