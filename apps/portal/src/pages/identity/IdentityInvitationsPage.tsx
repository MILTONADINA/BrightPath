/**
 * /identity/invitations (US-21.2, FR-007). Thin page: the school picker lists
 * only server-authorized leaf schools the auth context holds (ADR-006 /
 * BP-ACCOUNT-MULTITENANT-001): the profile school plus the `grant_schools` of
 * GET /auth/roles. It does not depend on GET /identity/contexts, which is not
 * in every release profile; the backend re-checks the school at issue. The access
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
import { useAuth } from "@/contexts/AuthContext";
import { authorizedSchoolsOf } from "@/lib/auth/current-school";
import { useInviteStaff } from "./useInviteStaff";
import { INVITE_CEILING_OPTIONS } from "./invite-ceiling-options";

/** The closed delegation projection; the backend re-checks the live ceiling. */
const CEILING_OPTIONS: InviteOption[] = [...INVITE_CEILING_OPTIONS];

export default function IdentityInvitationsPage() {
  const online = useOnlineStatus();
  const auth = useAuth();
  const invite = useInviteStaff();
  const tenantId = auth.getCurrentTenantId() ?? "";
  const schools = authorizedSchoolsOf(auth.profile, auth.grantSchools ?? []);

  const state: IdentityViewState<InviteStaffData> = auth.isLoading
    ? { kind: "loading" }
    : schools.length === 0
      ? { kind: "empty" }
      : {
          kind: "ready",
          data: {
            schools: schools.map((organizationId) => ({
              value: organizationId,
              label: identityContextText({ tenant_id: tenantId, organization_id: organizationId }),
            })),
            ceilingOptions: CEILING_OPTIONS,
          },
        };
  const retryLoad = () => {
    // A failed reload keeps the current answer; the form shows its own state.
    void auth.refreshUserData().catch(() => undefined);
  };

  return (
    <IdentityTenantFormatProvider>
      <Box sx={{ maxWidth: 720, mx: "auto", p: { xs: 1, sm: 3 } }}>
        <InviteStaffForm
          state={state}
          online={online}
          submitting={invite.submitting}
          result={invite.result}
          onSubmit={invite.submitConfirmed}
          onRevoke={invite.revoke}
          onReissue={invite.reissue}
          onDismissLink={invite.dismissLink}
          onRetryLoad={retryLoad}
        />
      </Box>
    </IdentityTenantFormatProvider>
  );
}
