import { buildInvitationEmailHtml } from './invitation-email.template';

describe('buildInvitationEmailHtml', () => {
  const baseParams = {
    schoolName: 'Bright Academy',
    displayName: 'Jane Doe',
    email: 'jane@example.com',
    role: 'Teacher',
    invitationUrl: 'https://example.com/accept',
    tempPassword: 'Temp1234',
    expiresInHours: 48,
  };

  it('escapes an HTML-injecting displayName instead of emitting raw markup', () => {
    const html = buildInvitationEmailHtml({
      ...baseParams,
      displayName: '<img src=x onerror=alert(1)>',
    });

    // The raw payload must NOT appear verbatim — it must be entity-escaped.
    expect(html).not.toContain('<img src=x onerror=alert(1)>');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });

  it('escapes injecting role and email fields', () => {
    const html = buildInvitationEmailHtml({
      ...baseParams,
      role: '<b>Admin</b>',
      email: '"><script>evil()</script>',
    });

    expect(html).not.toContain('<b>Admin</b>');
    expect(html).toContain('&lt;b&gt;Admin&lt;/b&gt;');
    expect(html).not.toContain('<script>evil()</script>');
    expect(html).toContain('&lt;script&gt;evil()&lt;/script&gt;');
  });

  it('uses the secure invitation link to create a password without emailing credentials', () => {
    const html = buildInvitationEmailHtml(baseParams);

    expect(html).toContain('create your password');
    expect(html).toContain(baseParams.invitationUrl);
    expect(html).not.toContain('Temporary Password');
    expect(html).not.toContain(baseParams.tempPassword);
  });

  it('IFE-36: a hostile school name renders as text, never as markup', () => {
    const hostile = '<a href=//evil.test>x</a>\r\nBcc: victim@example.test';
    const html = buildInvitationEmailHtml({
      ...baseParams,
      schoolName: hostile,
    });

    expect(html).not.toContain('<a href=//evil.test>');
    expect(html).not.toContain('</a>\r\nBcc');
    expect(html).toContain('&lt;a href=//evil.test&gt;x&lt;/a&gt;');
    // Heading, body sentence and footer all carry the escaped form.
    expect(html.split('&lt;a href=//evil.test&gt;').length - 1).toBe(3);
  });

  it('IFE-36: the invitation URL cannot break out of its href attribute', () => {
    const html = buildInvitationEmailHtml({
      ...baseParams,
      invitationUrl: 'https://example.test/accept#t=a"><script>evil()</script>',
    });

    expect(html).not.toContain('"><script>evil()</script>');
    expect(html).toContain(
      'href="https://example.test/accept#t=a&quot;&gt;&lt;script&gt;evil()&lt;/script&gt;"',
    );
  });

  it('IFE-36: no interpolated string value reaches the body unescaped', () => {
    const marker = '<i>"\'&';
    const html = buildInvitationEmailHtml({
      schoolName: `s${marker}`,
      displayName: `d${marker}`,
      email: `e${marker}`,
      role: `r${marker}`,
      invitationUrl: `u${marker}`,
      expiresInHours: 48,
    });

    expect(html).not.toContain(marker);
    expect(html).not.toMatch(/<i>/);
  });
});
