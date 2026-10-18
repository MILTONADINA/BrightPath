import {
  plainField,
  renderTransactionalMail,
  type TransactionalMailContent,
} from './transactional-mail.templates';
import type { TransactionalMailKind } from './transactional-mail.port';

const LINK =
  'https://portal.brightpath.example/set-password#token=k1.abc_DEF-123';
const AT = new Date('2026-10-08T13:45:30.000Z');
const content = (
  over: Partial<TransactionalMailContent> = {},
): TransactionalMailContent => ({
  schoolName: 'Kisumu Day School',
  recipientName: 'Amina Otieno',
  role: 'teacher',
  link: LINK,
  at: AT,
  ...over,
});

describe('INV-SEC-031 transactional mail templates', () => {
  it.each([
    [
      'account_setup',
      'Set up your Kisumu Day School account',
      'Set your password',
    ],
    [
      'invitation',
      'You are invited to join Kisumu Day School',
      'Accept the invitation',
    ],
    [
      'password_recovery',
      'Reset your Kisumu Day School password',
      'Choose a new password',
    ],
  ] as const)(
    '%s renders subject, action link and a plain-text alternative',
    (kind, subject, action) => {
      const mail = renderTransactionalMail(kind, content());
      expect(mail.subject).toBe(subject);
      expect(mail.html).toContain(`href="${LINK}"`);
      expect(mail.html).toContain(action);
      expect(mail.text).toContain(LINK);
      expect(mail.text).toContain('Hello Amina Otieno,');
      expect(mail.html).toContain('expires 2026-10-08 13:45 UTC');
      expect(`${mail.html}${mail.text}`).not.toContain('undefined');
      expect(`${mail.html}${mail.text}`).not.toContain('null');
    },
  );

  it('the invitation names the role; the notice carries no link at all', () => {
    expect(renderTransactionalMail('invitation', content()).text).toContain(
      'as teacher',
    );
    const notice = renderTransactionalMail(
      'password_changed',
      content({ link: null }),
    );
    expect(notice.subject).toBe('Your Kisumu Day School password was changed');
    expect(notice.html).not.toContain('<a ');
    expect(notice.text).not.toContain('http');
    expect(notice.text).toContain('contact your school administrator');
    // A notice never needs a link, and one is ignored if a caller passes it.
    expect(
      renderTransactionalMail('password_changed', content()).html,
    ).not.toContain('<a ');
  });

  it('refuses to render an action mail without its link', () => {
    for (const kind of [
      'account_setup',
      'invitation',
      'password_recovery',
    ] as TransactionalMailKind[])
      expect(() =>
        renderTransactionalMail(kind, content({ link: null })),
      ).toThrow('Mail link is required');
  });

  it('escapes every client-controlled field and keeps the subject one clean line', () => {
    const mail = renderTransactionalMail(
      'invitation',
      content({
        schoolName: 'Evil <script>alert(1)</script>\r\nBcc: attacker@x.example',
        recipientName: '<img src=x onerror=alert(1)>',
        role: '"><svg onload=alert(1)>',
        link: 'https://portal.brightpath.example/accept-invitation#token=k1.a"b',
      }),
    );
    expect(mail.subject).not.toMatch(/[\r\n]/);
    expect(mail.subject).toContain('Evil');
    for (const markup of [
      '<script>alert(1)</script>',
      '<img src=x onerror=alert(1)>',
      '"><svg onload=alert(1)>',
      'k1.a"b',
    ])
      expect(mail.html).not.toContain(markup);
    expect(mail.html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(mail.html).toContain('k1.a&quot;b');
  });

  it('falls back to safe defaults for blank fields and an unusable instant', () => {
    const mail = renderTransactionalMail(
      'password_recovery',
      content({
        schoolName: '   ',
        recipientName: null,
        role: null,
        at: new Date(NaN),
      }),
    );
    expect(mail.subject).toBe('Reset your BrightPath password');
    expect(mail.text).toMatch(/^Hello,\n/);
    expect(mail.text).toContain('expires a short time from now');
    expect(
      renderTransactionalMail('invitation', content({ role: null, at: null }))
        .text,
    ).toContain('as a member of staff');
  });

  it('bounds, flattens and strips control characters from a field', () => {
    expect(plainField('  a\u0000b\tc\n d  ', 'x')).toBe('a b c d');
    expect(plainField('y'.repeat(300), 'x')).toHaveLength(100);
    expect(plainField(undefined, 'fallback')).toBe('fallback');
    expect(plainField('  ', 'fallback')).toBe('fallback');
  });
});
