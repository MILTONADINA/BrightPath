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
    expect(html).toContain(
      '&lt;img src=x onerror=alert(1)&gt;',
    );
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
});
