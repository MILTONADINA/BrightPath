import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { Box, Card, CardContent, CardHeader, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE } from "@/lib/invitations/invitationEmail";
import { AcceptInvitationLoading, AcceptInvitationError } from "./acceptInvitationViews";
import {
  INVITATION_CONNECTION_ERROR_MESSAGE,
  formatInvitationRoleLabel,
} from "./acceptInvitationViews.helpers";
import { useInvitationFragmentToken } from "./accept-invitation/invitationToken";
import { useInvitationPreview } from "./accept-invitation/acceptInvitationApi";
import { useAcceptInvitationSubmit } from "./accept-invitation/useAcceptInvitationSubmit";
import { MaskedInvitationSummary } from "./accept-invitation/MaskedInvitationSummary";
import { AcceptInvitationForm } from "./accept-invitation/AcceptInvitationForm";
import {
  DOMAIN_ONBOARDING_REQUIRED,
  normalizeCustomInvitationRole,
} from "./accept-invitation/invitationRole";

/**
 * Accept screen (BFF ceremony) — feature 96 FR-009, US-96.3, O-96-3.
 *
 * - The token is read from the URL fragment (`/accept#t=<token>`) and posted
 *   in a request body only; a legacy `?token=` / path-token link is rewritten
 *   into the fragment (see invitationToken.ts).
 * - Every invalid-link cause (unknown, revoked, expired, used, re-issued,
 *   wrong account) shows ONE generic message with no revoked-vs-expired hint.
 * - A valid pending invitation shows school name, role label and a masked
 *   address only; the full address, username and display name never reach
 *   the browser.
 */
export default function AcceptInvitation() {
  const navigate = useNavigate();
  const onNavigate = (path: string) => {
    void navigate(path); // void: router navigation does not reject unhandled
  };
  const token = useInvitationFragmentToken();
  const previewQuery = useInvitationPreview(token);
  const preview = previewQuery.data;
  const form = useAcceptInvitationSubmit(token, preview, onNavigate);

  if (!token) return <AcceptInvitationError onNavigate={onNavigate} />;

  if (previewQuery.isLoading) return <AcceptInvitationLoading />;

  if (previewQuery.isError) {
    return (
      <AcceptInvitationError
        error={INVITATION_CONNECTION_ERROR_MESSAGE}
        title="Invitation Unavailable"
        showRequestNew={false}
        onRetry={() => { void previewQuery.refetch(); }}
        onNavigate={onNavigate}
      />
    );
  }

  if (!preview || !preview.valid) return <AcceptInvitationError onNavigate={onNavigate} />;

  if (!normalizeCustomInvitationRole(preview.role) || !preview.maskedEmail) {
    return (
      <AcceptInvitationError
        error={
          !preview.maskedEmail
            ? USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE
            : DOMAIN_ONBOARDING_REQUIRED
        }
        title="Account Setup Unavailable"
        showSignIn={false}
        showRequestNew={false}
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2 }}>
      <Card sx={{ width: '100%', maxWidth: 'md' }}>
        <CardHeader
          disableTypography
          title={
            <Typography component="h1" variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CheckCircleIcon sx={{ height: 20, width: 20, color: 'success.main' }} aria-hidden />
              Complete Your Account Setup
            </Typography>
          }
          subheader={
            <Typography sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
              You&apos;ve been invited to join as{" "}
              <strong>{formatInvitationRoleLabel(preview.role)}</strong>
            </Typography>
          }
        />
        <CardContent>
          <MaskedInvitationSummary
            role={preview.role}
            schoolName={preview.schoolName}
            maskedEmail={preview.maskedEmail}
          />
          <AcceptInvitationForm
            values={form.values}
            validationErrors={form.validationErrors}
            error={form.error}
            submitting={form.submitting}
            onChange={form.setField}
            onSubmit={form.handleSubmit}
          />
        </CardContent>
      </Card>
    </Box>
  );
}
