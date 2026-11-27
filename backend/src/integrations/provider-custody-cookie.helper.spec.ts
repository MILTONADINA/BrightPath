import {
  issueBrowserBinding,
  readCookie,
  takeBrowserBinding,
} from './provider-custody-cookie.helper';
import { OAUTH_BROWSER_COOKIE } from './provider-custody.helper';

const res = () => ({ cookie: jest.fn(), clearCookie: jest.fn() });

describe('provider custody browser-binding cookie', () => {
  describe('readCookie', () => {
    it('returns empty for a missing header or absent cookie', () => {
      expect(readCookie(undefined, 'a')).toBe('');
      expect(readCookie('', 'a')).toBe('');
      expect(readCookie('b=1; c=2', 'a')).toBe('');
    });

    it('finds a named cookie among others, trimming and URL-decoding', () => {
      expect(readCookie('x=1;  a = hello%20world ; y=2', 'a')).toBe(
        'hello world',
      );
      expect(readCookie('a=b=c', 'a')).toBe('b=c');
    });

    it('skips malformed parts without "=" and does not match name prefixes', () => {
      expect(readCookie('junk; ab=1; a=2', 'a')).toBe('2');
    });

    it('fails closed on an undecodable value', () => {
      expect(readCookie('a=%E0%A4%A', 'a')).toBe('');
    });
  });

  it('issues a fresh HttpOnly secure lax cookie scoped to the OAuth routes only', () => {
    const r = res();
    const one = issueBrowserBinding(r as never);
    const two = issueBrowserBinding(r as never);
    expect(one).not.toBe(two);
    expect(one.length).toBeGreaterThanOrEqual(43);
    expect(r.cookie).toHaveBeenCalledWith(
      OAUTH_BROWSER_COOKIE,
      one,
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/api/v1/integrations/oauth',
        maxAge: expect.any(Number),
      }),
    );
  });

  it('takes the binding once: reads it and clears the cookie on the same path', () => {
    const r = res();
    expect(takeBrowserBinding(`${OAUTH_BROWSER_COOKIE}=abc`, r as never)).toBe(
      'abc',
    );
    expect(r.clearCookie).toHaveBeenCalledWith(OAUTH_BROWSER_COOKIE, {
      path: '/api/v1/integrations/oauth',
    });
  });

  it('accepts a repeated Cookie header array and still clears when the cookie is missing', () => {
    const r = res();
    expect(
      takeBrowserBinding(['q=1', `${OAUTH_BROWSER_COOKIE}=xyz`], r as never),
    ).toBe('xyz');
    expect(takeBrowserBinding(undefined, r as never)).toBe('');
    expect(r.clearCookie).toHaveBeenCalledTimes(2);
  });
});
