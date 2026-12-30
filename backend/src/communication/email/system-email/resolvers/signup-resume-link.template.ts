import { escapeHtml } from '../../../../common/escape-html';

/**
 * ONE rendering source for SIGNUP_RESUME_LINK.
 *
 * The caller keeps rendering the message it hands to EmailService, and the
 * server resolver independently renders the reserved envelope. Slice B rejects
 * a send whose compatibility options differ from that envelope, so both sides
 * must derive the bytes from this module rather than from copies that can
 * drift (`assertCompatibleSystemOptions`).
 */
export const DEFAULT_PORTAL_BASE_URL = 'https://bright-path-ten.vercel.app';
export const SIGNUP_RESUME_PATH = '/resume-signup';
export const SIGNUP_RESUME_LINK_SUBJECT = 'Resume your BrightPath signup';
export const SIGNUP_RESUME_LINK_TEMPLATE_VERSION = 'signup-resume-link-v1';

/** The served portal route is /resume-signup (not /signup/resume). */
export function signupResumeLinkUrl(
  admittedBase: string,
  token: string,
  email: string,
): string {
  return `${admittedBase}?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
}

export function signupResumeLinkContent(
  fullName: string,
  resumeUrl: string,
): { html: string; text: string } {
  // INV-SEC-060: full_name is user-supplied; it reaches the email as text only.
  const name = escapeHtml(fullName);
  // INV-SEC-117 covers URL attributes even when the URL is server-built.
  const safeResumeUrl = escapeHtml(resumeUrl);
  const html = `
      <p>Hello ${name},</p>
      <p>You started creating your BrightPath account but didn't finish.</p>
      <p><a href="${safeResumeUrl}">Resume your signup</a></p>
      <p>If you didn't request this, you can safely ignore this email.</p>
    `;
  // Plain-text alternative: the URL is on the same approved origin, so the
  // boundary's origin scan sees one origin for both parts.
  const text = `Hello ${fullName},

You started creating your BrightPath account but didn't finish.
Resume your signup: ${resumeUrl}

If you didn't request this, you can safely ignore this email.`;
  return { html, text };
}
