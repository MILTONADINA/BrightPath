/**
 * /identity/invitations (US-21.2, FR-007). Thin page: the school picker lists
 * only server-authorized leaf schools from GET /identity/contexts; the access
 * picker lists the closed catalogue delegation of a school administrator
 * (`ceiling:<role>`, invite-ceiling-options.ts). No endpoint returns the
 * inviter's own ceiling, so the backend's live ceiling check at issue is what
 * refuses an option above it (BP-INVITATION-ISSUE-001).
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
import { INVITE_CEILING_OPTIONS } from "./invite-ceiling-options";

/** The closed delegation projection; the backend re-checks the live ceiling. */
const CEILING_OPTIONS: InviteOption[] = [...INVITE_CEILING_OPTIONS];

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
            ceilingOptions: CEILING_OPTIONS,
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
