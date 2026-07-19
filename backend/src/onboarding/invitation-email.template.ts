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
  tempPassword: string;
  expiresInHours: number;
}): string {
  const {
    schoolName,
    displayName,
    email,
    role,
    invitationUrl,
    tempPassword,
    expiresInHours,
  } = params;

  // Escape client-supplied fields before raw-template interpolation to prevent
  // stored HTML injection into the recipient's inbox (same class as the R52
  // report-card fix). displayName/role/email originate from attacker-controlled
  // invitation input.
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
            <h1 style="color: white; margin: 0;">Welcome to ${schoolName}!</h1>
          </div>
          <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px;">
            <p style="font-size: 16px;">Hello ${safeDisplayName},</p>
            <p style="font-size: 16px;">You've been invited to join <strong>${schoolName}</strong> as a <strong>${safeRole}</strong>.</p>
            <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea;">
              <h3 style="margin-top: 0; color: #667eea;">Your Login Credentials</h3>
              <p style="margin: 10px 0;"><strong>Email:</strong> ${safeEmail}</p>
              <p style="margin: 10px 0;"><strong>Temporary Password:</strong> <code style="background: #f0f0f0; padding: 4px 8px; border-radius: 4px; font-size: 14px;">${tempPassword}</code></p>
            </div>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${invitationUrl}" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-size: 16px; font-weight: bold; display: inline-block;">Accept Invitation</a>
            </div>
            <p style="font-size: 14px; color: #666;">This invitation expires in ${expiresInHours} hours.</p>
            <p style="font-size: 14px; color: #666; margin-top: 30px;">
              <strong>Important:</strong> Please change your password after your first login for security.
            </p>
          </div>
          <div style="text-align: center; margin-top: 20px; padding: 20px; font-size: 12px; color: #999;">
            <p>If you didn't expect this invitation, please ignore this email.</p>
            <p>&copy; ${new Date().getFullYear()} ${schoolName}. All rights reserved.</p>
          </div>
        </body>
      </html>
    `;
}
