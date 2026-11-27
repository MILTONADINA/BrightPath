import {
  RedirectAllowlistEntry,
  isWellFormedAllowlistEntry,
  matchRedirectTarget,
} from './redirect-allowlist.helper';

const ENTRIES: RedirectAllowlistEntry[] = [
  {
    surface: 'portal',
    origin: 'https://portal.example.org',
    pathPrefix: '/reset-password',
  },
  {
    surface: 'portal',
    origin: 'https://portal.example.org',
    pathPrefix: '/invite/',
  },
  { surface: 'marketing', origin: 'https://www.example.org', pathPrefix: '/' },
];

describe('FR-008 redirect allowlist matcher', () => {
  it.each([
    'https://portal.example.org/reset-password',
    'https://portal.example.org/reset-password/step?x=1',
    'https://PORTAL.example.org/invite/abc',
    'https://portal.example.org:443/reset-password',
  ])('admits exact origin and path %p', (raw) => {
    expect(matchRedirectTarget(raw, 'portal', ENTRIES).allowed).toBe(true);
  });

  it.each([
    ['', 'empty'],
    [
      'https://portal.example.org.evil.example/reset-password',
      'origin_not_allowed',
    ],
    ['https://portal.example.org@evil.example/reset-password', 'userinfo'],
    ['https://user:pw@portal.example.org/reset-password', 'userinfo'],
    ['//evil.example/reset-password', 'protocol_relative'],
    ['https:\\\\evil.example', 'backslash'],
    ['/reset-password', 'not_absolute'],
    ['javascript:alert(1)', 'origin_not_allowed'],
    ['http://portal.example.org/reset-password', 'origin_not_allowed'],
    ['https://portal.example.org/reset-passwordX', 'path_not_allowed'],
    ['https://portal.example.org/reset-password/../admin', 'path_traversal'],
    [
      'https://portal.example.org/reset-password/%2e%2e/admin',
      'path_traversal',
    ],
    [
      'https://portal.example.org/reset-password/%252e%252e/admin',
      'path_traversal',
    ],
    ['https://portal.example.org/reset-password/%zz', 'path_traversal'],
    ['https://portal.example.org/reset-password\r\nx', 'control_character'],
    ['https://portal.example.org/reset-password x', 'control_character'],
    ['https://www.example.org/', 'origin_not_allowed'],
  ])('refuses %p (%s)', (raw, reason) => {
    expect(matchRedirectTarget(raw, 'portal', ENTRIES)).toEqual({
      allowed: false,
      reason,
    });
  });

  it('scopes entries by surface', () => {
    expect(
      matchRedirectTarget(
        'https://www.example.org/pricing',
        'marketing',
        ENTRIES,
      ).allowed,
    ).toBe(true);
  });

  it('accepts only exact https (or localhost http) entries without wildcards', () => {
    expect(isWellFormedAllowlistEntry(ENTRIES[0])).toBe(true);
    expect(
      isWellFormedAllowlistEntry({
        surface: 'portal',
        origin: 'http://localhost:8080',
        pathPrefix: '/',
      }),
    ).toBe(true);
    expect(
      isWellFormedAllowlistEntry({
        surface: 'portal',
        origin: 'http://example.org',
        pathPrefix: '/',
      }),
    ).toBe(false);
    expect(
      isWellFormedAllowlistEntry({
        surface: 'portal',
        origin: 'https://example.org/',
        pathPrefix: '/',
      }),
    ).toBe(false);
    expect(
      isWellFormedAllowlistEntry({
        surface: 'portal',
        origin: 'https://example.org',
        pathPrefix: '/a/*',
      }),
    ).toBe(false);
    expect(
      isWellFormedAllowlistEntry({
        surface: 'portal',
        origin: 'https://example.org',
        pathPrefix: 'a',
      }),
    ).toBe(false);
    expect(
      isWellFormedAllowlistEntry({
        surface: 'portal',
        origin: 'https://example.org',
        pathPrefix: '/a/../b',
      }),
    ).toBe(false);
    expect(
      isWellFormedAllowlistEntry({
        surface: 'portal',
        origin: 'not a url',
        pathPrefix: '/',
      }),
    ).toBe(false);
  });
});
