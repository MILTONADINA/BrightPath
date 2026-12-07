import { escapeHtml } from '../common/escape-html';

/**
 * HTML body for the user-invitation email.
 * Extracted from OnboardingService to keep that service under its line budget.
 */
export function buildInvitationEmailHtml(params: {
  schoolName: string;
  displayName: string;
  email: string;
  role: string;
  invitationUrl: string;
  expiresInHours: number;
}): string {
  const {
    schoolName,
    displayName,
    email,
    role,
    invitationUrl,
    expiresInHours,
  } = params;

  // INV-SEC-117: every interpolated string is escaped, whatever its origin
  // today. displayName/role/email are attacker-controlled invitation input;
  // schoolName and invitationUrl are config/server-built now, but one
  // "use tenant.name" change would make a raw value stored HTML injection
  // into mail from our domain (IFE-36).
  const safeSchoolName = escapeHtml(schoolName);
  const safeInvitationUrl = escapeHtml(invitationUrl);
  const safeDisplayName = escapeHtml(displayName);
  const safeRole = escapeHtml(role);
  const safeEmail = escapeHtml(email);

  return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
            <h1 style="color: white; margin: 0;">Welcome to ${safeSchoolName}!</h1>
          </div>
          <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px;">
            <p style="font-size: 16px;">Hello ${safeDisplayName},</p>
            <p style="font-size: 16px;">You've been invited to join <strong>${safeSchoolName}</strong> as a <strong>${safeRole}</strong>.</p>
            <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea;">
              <h3 style="margin-top: 0; color: #667eea;">Set Up Your Account</h3>
              <p style="margin: 10px 0;"><strong>Account email:</strong> ${safeEmail}</p>
              <p style="margin: 10px 0;">Use the secure invitation link below to create your password and finish setting up your account.</p>
            </div>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${safeInvitationUrl}" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-size: 16px; font-weight: bold; display: inline-block;">Create Password</a>
            </div>
            <p style="font-size: 14px; color: #666;">This invitation expires in ${expiresInHours} hours.</p>
            <p style="font-size: 14px; color: #666; margin-top: 30px;">
              <strong>Important:</strong> This link is unique to your invitation. Do not forward it.
            </p>
          </div>
          <div style="text-align: center; margin-top: 20px; padding: 20px; font-size: 12px; color: #999;">
            <p>If you didn't expect this invitation, please ignore this email.</p>
            <p>&copy; ${new Date().getFullYear()} ${safeSchoolName}. All rights reserved.</p>
          </div>
        </body>
      </html>
    `;
}
