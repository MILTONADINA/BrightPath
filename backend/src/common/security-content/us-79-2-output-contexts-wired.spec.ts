import { readdirSync, readFileSync } from 'fs';
import { join, relative, sep } from 'path';
import { Logger } from '@nestjs/common';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { RedirectAllowlistService } from './redirect-allowlist.service';
import {
  admitPortalReturnTarget,
  isRedirectRefusal,
} from './return-target.helper';
import {
  setDownloadHeaders,
  setValidatedHeader,
} from './download-headers.helper';
import { SECURITY_CONTENT_SIGNALS } from './security-content.signals';
import {
  deliverPendingAccountSetup,
  type AttemptMetadata,
} from '../../queues/provisioning-attempt-reconciliation.helper';

/**
 * US-79.2 (BP-BLUEPRINT-0423-AC-001): the reviewed encoders and the redirect
 * allowlist are WIRED into the business paths, not only unit-tested helpers.
 * (1) FR-008: every server-built return target goes through
 *     RedirectAllowlistService.assertRedirectAllowed; empty allowlist refuses.
 * (2) FR-007: every hand-built download header goes through
 *     attachmentDisposition()/validateHeaderValue().
 */

const SRC = join(__dirname, '..', '..');
const read = (rel: string) => readFileSync(join(SRC, rel), 'utf8');

function allowlist(rows: { origin: string; path_prefix: string }[]) {
  const findMany = jest
    .fn()
    .mockResolvedValue(rows.map((r) => ({ surface: 'portal', ...r })));
  const prisma = { redirect_allowlist: { findMany } };
  return { service: new RedirectAllowlistService(prisma as never), findMany };
}

const metadata: AttemptMetadata = {
  schema_version: 1,
  normalized_email: 'new.user@example.test',
  role: 'teacher',
  frontend_url: 'https://portal.example.test',
  expected_resources: [],
  effect_fingerprint: 'fp',
  owner_token: 'owner',
  stage: 'setup_pending',
  auth_user_id: 'auth-1',
  updated_at: new Date(0).toISOString(),
};

describe('US-79.2 output contexts are wired into business paths', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  describe('(1) FR-008 server-built return targets', () => {
    it('an empty allowlist refuses the recovery redirect before any provider link is minted', async () => {
      const { service } = allowlist([]);
      const generateLink = jest.fn();
      const client = {
        auth: { admin: { generateLink } },
        functions: { invoke: jest.fn() },
      };
      const refusal = await deliverPendingAccountSetup(
        client as never,
        metadata,
        'tenant-a',
        'service-key',
        (t) => service.assertRedirectAllowed(t, 'portal', new Date()),
      ).catch((e: unknown) => e);
      expect(refusal).toBeInstanceOf(DomainException);
      expect((refusal as DomainException).code).toBe(
        ErrorCode.SECURITY_REDIRECT_NOT_ALLOWED,
      );
      expect((refusal as DomainException).getStatus()).toBe(400);
      expect(generateLink).not.toHaveBeenCalled();
      // The refusal signal carries no payload: no target URL, no email.
      const logged = warn.mock.calls.map((c) => String(c[0])).join('\n');
      expect(logged).toContain(SECURITY_CONTENT_SIGNALS.redirectRefused);
      expect(logged).not.toContain('portal.example.test');
      expect(logged).not.toContain(metadata.normalized_email);
    });

    it('an exact allowlist entry admits the recovery redirect; a look-alike origin is refused', async () => {
      const { service } = allowlist([
        {
          origin: 'https://portal.example.test',
          path_prefix: '/reset-password',
        },
      ]);
      const generateLink = jest.fn().mockResolvedValue({
        data: { properties: { action_link: 'https://setup.test/link' } },
        error: null,
      });
      const invoke = jest
        .fn()
        .mockResolvedValue({ data: { success: true }, error: null });
      const client = {
        auth: { admin: { generateLink } },
        functions: { invoke },
      };
      const admit = (t: string) =>
        service.assertRedirectAllowed(t, 'portal', new Date());
      await deliverPendingAccountSetup(
        client as never,
        metadata,
        'tenant-a',
        'k',
        admit,
      );
      expect(generateLink.mock.calls[0][0].options.redirectTo).toBe(
        'https://portal.example.test/reset-password',
      );

      generateLink.mockClear();
      await expect(
        deliverPendingAccountSetup(
          client as never,
          {
            ...metadata,
            frontend_url: 'https://portal.example.test.evil.example',
          },
          'tenant-a',
          'k',
          admit,
        ),
      ).rejects.toBeInstanceOf(DomainException);
      expect(generateLink).not.toHaveBeenCalled();
    });

    it('invitation and resume targets are admitted before the secret token is appended', async () => {
      const assertRedirectAllowed = jest.fn(async (t: string) => t);
      await expect(
        admitPortalReturnTarget(
          { assertRedirectAllowed },
          'https://portal.example.test///',
          '/accept-invitation',
        ),
      ).resolves.toBe('https://portal.example.test/accept-invitation');
      expect(assertRedirectAllowed.mock.calls[0][0]).not.toContain('token');
      expect(assertRedirectAllowed.mock.calls[0][1]).toBe('portal');

      const { service } = allowlist([]);
      const refused = await admitPortalReturnTarget(
        service,
        'https://portal.example.test',
        '/resume-signup',
      ).catch((e: unknown) => e);
      expect(isRedirectRefusal(refused)).toBe(true);
      expect(isRedirectRefusal(new Error('db down'))).toBe(false);
    });

    it.each([
      [
        'queues/provisioning-attempt-reconciliation.service.ts',
        'assertRedirectAllowed',
      ],
      ['auth/signup-intents.service.ts', 'admitPortalReturnTarget'],
      ['onboarding/onboarding.service.ts', 'admitPortalReturnTarget'],
    ])('%s routes its return target through the allowlist', (file, call) => {
      expect(read(file)).toContain(call);
    });
  });

  describe('(2) FR-007 header context on download responses', () => {
    it('builds an attachment disposition, nosniff and a validated type', () => {
      const setHeader = jest.fn();
      setDownloadHeaders(
        { setHeader },
        {
          contentType: 'application/pdf',
          filename: 'report "a";\r\nSet-Cookie: x=1.pdf',
          contentLength: 10,
        },
      );
      const headers = Object.fromEntries(setHeader.mock.calls);
      expect(headers['Content-Type']).toBe('application/pdf');
      expect(headers['Content-Disposition']).toMatch(
        /^attachment; filename="[^"\r\n]*"; filename\*=UTF-8''/,
      );
      expect(headers['Content-Disposition']).not.toMatch(/[\r\n]/);
      expect(headers['X-Content-Type-Options']).toBe('nosniff');
      expect(headers['Content-Length']).toBe(10);
    });

    it('refuses (never strips) a control character in any dynamic header value', () => {
      const setHeader = jest.fn();
      expect(() =>
        setDownloadHeaders(
          { setHeader },
          { contentType: 'text/csv\r\nX-Evil: 1', filename: 'a.csv' },
        ),
      ).toThrow(DomainException);
      expect(() =>
        setValidatedHeader({ setHeader }, 'X-Trace', 'a\nb'),
      ).toThrow(DomainException);
      expect(() =>
        setDownloadHeaders(
          { setHeader },
          { contentType: 'text/csv', filename: 'a.csv', contentLength: -1 },
        ),
      ).toThrow(DomainException);
      expect(setHeader).not.toHaveBeenCalled();
      setValidatedHeader({ setHeader }, 'X-Trace', 'abc');
      expect(setHeader).toHaveBeenCalledWith('X-Trace', 'abc');
    });

    it.each([
      'calendar/calendar-tools.controller.ts',
      'academic/report-cards/report-cards.controller.ts',
      'finance/finance-reports.controller.ts',
      'export/export-students.controller.ts',
      'export/export-grades.controller.ts',
    ])('%s sets download headers only through setDownloadHeaders', (file) => {
      const source = read(file);
      expect(source).toContain('setDownloadHeaders(res, {');
      expect(source).not.toMatch(/['"]Content-Disposition['"]/);
      expect(source).not.toMatch(/attachment; filename=/);
    });

    it('no other backend source hand-builds a Content-Disposition value', () => {
      const walk = (dir: string): string[] =>
        readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
          const full = join(dir, entry.name);
          if (entry.isDirectory()) return walk(full);
          return entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts')
            ? [full]
            : [];
        });
      const hits = walk(SRC)
        .filter((f) =>
          readFileSync(f, 'utf8').includes('attachment; filename='),
        )
        .map((f) => relative(SRC, f).split(sep).join('/'));
      expect(hits).toEqual([
        'common/security-content/context-encoders.helper.ts',
      ]);
    });
  });
});
