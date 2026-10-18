import { escapeHtml } from '../common/escape-html';
import type { TransactionalMailKind } from './transactional-mail.port';

export interface TransactionalMailContent {
  schoolName: string;
  recipientName: string | null;
  role: string | null;
  /** Already built by the operation from the configured origin; null for notices. */
  link: string | null;
  /** Link expiry, or the instant of a notified change. */
  at: Date | null;
}

export interface RenderedMail {
  subject: string;
  html: string;
  text: string;
}

const MAX_FIELD = 100;

/** C0 controls, DEL and the Unicode line/paragraph separators. */
function isLineOrControlCharacter(code: number): boolean {
  return code <= 0x1f || code === 0x7f || code === 0x2028 || code === 0x2029;
}

/** Header- and markup-safe single-line text: no control characters, bounded. */
export function plainField(
  value: string | null | undefined,
  fallback: string,
): string {
  const cleaned = Array.from(value ?? '', (ch) =>
    isLineOrControlCharacter(ch.charCodeAt(0)) ? ' ' : ch,
  )
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_FIELD);
  return cleaned.length > 0 ? cleaned : fallback;
}

function instant(value: Date | null): string {
  return value && Number.isFinite(value.getTime())
    ? `${value.toISOString().slice(0, 16).replace('T', ' ')} UTC`
    : 'a short time from now';
}

interface Copy {
  subject: (school: string) => string;
  heading: string;
  intro: (school: string, role: string) => string;
  action: string | null;
  note: (when: string) => string;
}

const COPY: Record<TransactionalMailKind, Copy> = {
  account_setup: {
    subject: (school) => `Set up your ${school} account`,
    heading: 'Set up your account',
    intro: (school) => `An account has been created for you at ${school}.`,
    action: 'Set your password',
    note: (when) =>
      `This link works once and expires ${when}. If you did not expect this email you can ignore it: nothing changes until the link is used.`,
  },
  invitation: {
    subject: (school) => `You are invited to join ${school}`,
    heading: 'You are invited',
    intro: (school, role) =>
      `You have been invited to join ${school} as ${role}.`,
    action: 'Accept the invitation and choose a password',
    note: (when) =>
      `This link is unique to your invitation, works once and expires ${when}. Do not forward it. If you did not expect this invitation you can ignore it.`,
  },
  password_recovery: {
    subject: (school) => `Reset your ${school} password`,
    heading: 'Reset your password',
    intro: (school) =>
      `We received a request to reset the password of your ${school} account.`,
    action: 'Choose a new password',
    note: (when) =>
      `This link works once and expires ${when}. If you did not ask for this, ignore this email: your password stays the same.`,
  },
  password_changed: {
    subject: (school) => `Your ${school} password was changed`,
    heading: 'Your password was changed',
    intro: (school) =>
      `The password of your ${school} account was just changed.`,
    action: null,
    note: (when) =>
      `The change was made at ${when}. If this was not you, contact your school administrator immediately.`,
  },
};

export function renderTransactionalMail(
  kind: TransactionalMailKind,
  content: TransactionalMailContent,
): RenderedMail {
  const copy = COPY[kind];
  const school = plainField(content.schoolName, 'BrightPath');
  const role = plainField(content.role, 'a member of staff');
  const name = plainField(content.recipientName, '');
  const greeting = name ? `Hello ${name},` : 'Hello,';
  const intro = copy.intro(school, role);
  const note = copy.note(instant(content.at));
  const action = copy.action;
  const link = action !== null ? content.link : null;
  if (action !== null && !link) throw new Error('Mail link is required');

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(copy.subject(school))}</title></head>
<body style="font-family: Arial, Helvetica, sans-serif; line-height: 1.5; color: #1f2933; max-width: 560px; margin: 0 auto; padding: 24px;">
<h1 style="font-size: 20px; margin: 0 0 16px;">${escapeHtml(copy.heading)}</h1>
<p>${escapeHtml(greeting)}</p>
<p>${escapeHtml(intro)}</p>${
    link && action
      ? `
<p><a href="${escapeHtml(link)}" style="display: inline-block; background: #1d4ed8; color: #ffffff; padding: 12px 20px; border-radius: 6px; text-decoration: none;">${escapeHtml(action)}</a></p>
<p style="font-size: 14px;">If the button does not work, copy this link into your browser:<br>${escapeHtml(link)}</p>`
      : ''
  }
<p style="font-size: 14px; color: #52606d;">${escapeHtml(note)}</p>
<p style="font-size: 12px; color: #7b8794;">${escapeHtml(school)}</p>
</body></html>`;

  const text = [
    greeting,
    '',
    intro,
    ...(link && action ? ['', `${action}:`, link] : []),
    '',
    note,
    '',
    school,
  ].join('\n');

  return { subject: copy.subject(school), html, text };
}
