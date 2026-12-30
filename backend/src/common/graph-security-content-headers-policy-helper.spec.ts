import {
  firstSchoolHeaderPolicy,
  securityContentHeadersPolicy as policy,
} from './graph-security-content-headers-policy-helper';

const PE_AS_PNG = Buffer.concat([
  Buffer.from('MZ', 'latin1'),
  Buffer.from([0x90, 0x00]),
]);

describe('securityContentHeadersPolicy', () => {
  it('BP-BLUEPRINT-0422-AC-001 Injection text, unknown authority fields and a mislabeled executable upload are neutralized', () => {
    // SQL-like text is data, never an authority field or an identifier.
    expect(
      policy.findAuthorityFields({ q: "' OR 1=1; DROP TABLE students; --" }),
    ).toEqual([]);
    expect(
      policy
        .findAuthorityFields({
          title: 'x',
          role: 'super_admin',
          tenant_id: 'other',
        })
        .map((f) => f.fieldClass),
    ).toEqual(['role', 'tenant']);
    expect(
      policy.findAuthorityFields(JSON.parse('{"__proto__":{"admin":true}}'))[0]
        .fieldClass,
    ).toBe('prototype_pollution');
    expect(policy.classifyUpload('image/png', PE_AS_PNG)).toMatchObject({
      disposition: 'reject',
      reason: 'executable_content',
    });
  });

  it('BP-BLUEPRINT-0423-AC-001 Hostile rich text, javascript URLs, CSV formulas, redirects and header values fail safely', () => {
    const rich = policy.sanitizeRichText(
      {
        type: 'doc',
        content: [
          { type: 'script', text: 'alert(1)' },
          { type: 'paragraph', content: [{ type: 'text', text: 'ok' }] },
        ],
      },
      { linkSurface: 'portal', linkDestinations: [] },
    );
    expect(rich.ok && rich.report.droppedNodes).toEqual(['script']);
    expect(
      policy.selectContextEncoder('url').encode('javascript:alert(1)'),
    ).toEqual({ ok: false, reason: 'disallowed_scheme' });
    expect(
      policy.selectContextEncoder('csv').encode('=HYPERLINK("http://evil")'),
    ).toEqual({
      ok: true,
      value: '"\'=HYPERLINK(""http://evil"")"',
    });
    expect(
      policy.matchRedirectTarget('https://evil.example/', 'portal', []),
    ).toEqual({ allowed: false, reason: 'origin_not_allowed' });
    expect(
      policy.selectContextEncoder('header').encode('a\r\nSet-Cookie: x'),
    ).toEqual({ ok: false, reason: 'control_character' });
  });

  it('BP-BLUEPRINT-0424-AC-001 Deployed responses with broad origins or missing cache controls fail release evidence', () => {
    const p = firstSchoolHeaderPolicy('portal', 'production', [
      'https://api.example.org',
    ]);
    expect(p).toMatchObject({
      approvedProviderOrigins: [],
      hstsPreloadApproved: false,
      allowViolationReporting: false,
      requireCsp: true,
    });
    const headers = {
      'cross-origin-embedder-policy': 'credentialless',
      'content-security-policy':
        "default-src 'self'; script-src 'self' https://js.stripe.com; connect-src 'self' https://*.supabase.co; frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
      'strict-transport-security':
        'max-age=31536000; includeSubDomains; preload',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'permissions-policy': 'camera=()',
      'cache-control': 'public, max-age=60',
      'access-control-allow-origin': '',
    };
    const d = policy.evaluateResponseHeaders(
      {
        url: 'https://portal.example.org/',
        status: 200,
        kind: 'success',
        sensitive: true,
        headers,
      },
      p,
    );
    expect(
      d.outcome === 'fail' && d.violations.map((v) => v.reason).sort(),
    ).toEqual(
      [
        'empty_value',
        'missing_no_store',
        'preload_before_domain_approval',
        'unapproved_origin',
        'wildcard_source',
      ].sort(),
    );
    expect(firstSchoolHeaderPolicy('api', 'staging', [])).toMatchObject({
      requireCsp: false,
      allowViolationReporting: true,
    });
    expect(policy.compareEnvironmentHeaderSets).toBeInstanceOf(Function);
  });
});
