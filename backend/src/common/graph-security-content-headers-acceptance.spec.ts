import * as fs from 'fs';
import * as path from 'path';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthorityFieldGuard } from './security-content/authority-field.guard';
import { admitUploadOrThrow } from './security-content/upload-disposition.helper';
import {
  attachmentDisposition,
  selectContextEncoder,
} from './security-content/context-encoders.helper';
import { matchRedirectTarget } from './security-content/redirect-allowlist.helper';
import { sanitizeRichText } from './security-content/rich-text-sanitizer.helper';
import { captureResponsePolicy } from './security-content/response-policy-capture.helper';
import { firstSchoolHeaderPolicy } from './graph-security-content-headers-policy-helper';
import {
  RAW_SQL_ALLOWLIST,
  UNSAFE_RAW_API,
} from './security-content/raw-sql-allowlist';

const ctx = (body: unknown) =>
  ({
    getType: () => 'http',
    getHandler: () => function h() {},
    getClass: () => class K {},
    switchToHttp: () => ({ getRequest: () => ({ body }) }),
  }) as unknown as ExecutionContext;

describe('security content headers acceptance', () => {
  it('BP-BLUEPRINT-0422-AC-001 Injection text, unknown authority fields and a mislabeled executable upload are neutralized', () => {
    const reflector = new Reflector();
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValue({ reviewedExemptions: [] });
    const guard = new AuthorityFieldGuard(reflector);
    // SQL-like filter text passes the authority rule untouched (it is bound as a parameter).
    expect(guard.canActivate(ctx({ search: "x' OR '1'='1" }))).toBe(true);
    expect(() =>
      guard.canActivate(ctx({ name: 'x', role: 'principal', tenant_id: 't2' })),
    ).toThrow();
    expect(() =>
      admitUploadOrThrow({
        mimetype: 'image/png',
        buffer: Buffer.concat([Buffer.from('MZ'), Buffer.alloc(8)]),
      }),
    ).toThrow('This file type is not allowed');
    // No unsafe raw query API appears in any allowlisted raw-SQL file.
    const src = path.resolve(__dirname, '..');
    for (const e of RAW_SQL_ALLOWLIST)
      expect(
        UNSAFE_RAW_API.test(fs.readFileSync(path.join(src, e.file), 'utf8')),
      ).toBe(false);
  });

  it('BP-BLUEPRINT-0423-AC-001 Hostile rich text, javascript URLs, CSV formulas, redirects and header values fail safely', () => {
    const allow = [
      {
        surface: 'portal' as const,
        origin: 'https://portal.example.org',
        pathPrefix: '/help',
      },
    ];
    const doc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'see',
              marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
            },
          ],
        },
        { type: 'iframe' },
      ],
    };
    const out = sanitizeRichText(doc, {
      linkSurface: 'portal',
      linkDestinations: allow,
    });
    expect(out.ok && out.doc).toEqual({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'see' }] },
      ],
    });
    for (const url of [
      'javascript:alert(1)',
      'data:text/html,x',
      'vbscript:x',
      '//evil.example',
    ]) {
      expect(selectContextEncoder('url').encode(url).ok).toBe(false);
    }
    expect(selectContextEncoder('csv').encode('@SUM(1)')).toEqual({
      ok: true,
      value: '"\'@SUM(1)"',
    });
    expect(
      matchRedirectTarget(
        'https://portal.example.org@evil.example/help',
        'portal',
        allow,
      ).allowed,
    ).toBe(false);
    expect(
      matchRedirectTarget('https://portal.example.org/help/a', 'portal', allow)
        .allowed,
    ).toBe(true);
    expect(selectContextEncoder('header').encode('ok\nInjected: 1').ok).toBe(
      false,
    );
    expect(attachmentDisposition('a\r\nb.pdf')).not.toMatch(/[\r\n]/);
  });

  it('BP-BLUEPRINT-0424-AC-001 Deployed responses with broad origins or missing cache controls fail release evidence', async () => {
    const policy = firstSchoolHeaderPolicy('portal', 'production', [
      'https://api.example.org',
    ]);
    const good = {
      'content-security-policy':
        "default-src 'self'; script-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
      'strict-transport-security': 'max-age=86400',
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
      'permissions-policy': 'camera=()',
      'cache-control': 'no-store',
      // T03: the portal host requires credentialless COEP on every response
      // kind; the API surface's policy is deliberately different.
      'cross-origin-embedder-policy': 'credentialless',
    };
    const targets = [
      { kind: 'success' as const, url: 'https://p/', sensitive: true },
      { kind: 'client_error' as const, url: 'https://p/404', sensitive: false },
      { kind: 'server_error' as const, url: 'https://p/500', sensitive: false },
      {
        kind: 'static_asset' as const,
        url: 'https://p/a.js',
        sensitive: false,
      },
      {
        kind: 'service_worker' as const,
        url: 'https://p/sw.js',
        sensitive: false,
      },
    ];
    const status = (u: string) =>
      u.endsWith('404') ? 404 : u.endsWith('500') ? 500 : 200;
    const plan = {
      artifactId: 'dpl_x',
      environment: 'production',
      policy,
      targets,
    };
    const pass = await captureResponsePolicy(
      plan,
      async (u) => ({ status: status(u), headers: good }),
      new Date(0),
    );
    expect(pass.outcome).toBe('pass');
    const missingCoepHeaders: Record<string, string> = { ...good };
    delete missingCoepHeaders['cross-origin-embedder-policy'];
    const missingCoep = await captureResponsePolicy(
      plan,
      async (u) => ({
        status: status(u),
        headers: missingCoepHeaders,
      }),
      new Date(0),
    );
    expect(missingCoep.outcome).toBe('fail');
    const broad = await captureResponsePolicy(
      plan,
      async (u) => ({
        status: status(u),
        headers: {
          ...good,
          'content-security-policy': `${good['content-security-policy']}; connect-src 'self' https://api.stripe.com`,
        },
      }),
      new Date(0),
    );
    expect(broad.outcome).toBe('fail');
    const cacheable = await captureResponsePolicy(
      plan,
      async (u) => ({
        status: status(u),
        headers: { ...good, 'cache-control': 'public, max-age=300' },
      }),
      new Date(0),
    );
    expect(cacheable.outcome).toBe('fail');
  });
});
