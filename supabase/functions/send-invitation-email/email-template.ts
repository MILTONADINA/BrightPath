// R46-03: pure (non-serving) helpers for the invitation email, extracted from
// index.ts so they are unit-testable WITHOUT importing index.ts (which calls
// serve() at module load and would require --allow-net). index.ts imports these.

/** True only for a well-formed absolute http:// or https:// URL. */
export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

// Escapes a body-supplied value before it is reflected into the invitation email
// HTML, so an attacker-controlled field cannot inject markup (defence in depth —
// the authorizeSendCaller gate in index.ts already restricts callers).
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function generateInvitationEmail(params: {
  invitation_url: string;
  inviter_name: string;
  role: string;
  school_name: string;
}): string {
  // Every reflected field is escaped before embedding. The invitation_url is
  // validated upstream (isHttpUrl) and additionally escaped here so a value with
  // an embedded quote cannot break out of the href attribute.
  const inviterName = escapeHtml(params.inviter_name);
  const schoolName = escapeHtml(params.school_name);
  const role = escapeHtml(params.role);
  const invitationUrl = escapeHtml(params.invitation_url);
  return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .button { display: inline-block; padding: 12px 24px; background: #2563eb; color: white; text-decoration: none; border-radius: 6px; margin: 20px 0; }
    .footer { margin-top: 30px; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <h1>You're Invited!</h1>
    <p>${inviterName} has invited you to join <strong>${schoolName}</strong> as a <strong>${role}</strong>.</p>
    <p>Click the button below to accept your invitation and set up your account:</p>
    <a href="${invitationUrl}" class="button">Accept Invitation</a>
    <p>This invitation will expire in 72 hours.</p>
    <p>If you didn't expect this invitation, you can safely ignore this email.</p>
    <div class="footer">
      <p>Powered by BrightPath - School Management Made Simple</p>
    </div>
  </div>
</body>
</html>
  `;
}
