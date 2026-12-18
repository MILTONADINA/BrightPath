/**
 * Feature 79 FR-017 row proof (S79): one focused test per requirement id.
 *
 * FR-017 (features/feature-79-security-content-headers.md): the rows
 * BP-BLUEPRINT-0422-001, 0423-001 and 0424-001 are CONTROL_PREREQUISITE rows
 * whose BP_GLOBAL_AC_001..012 cells are PENDING and 013 APPLIES. Under
 * BP-GLOBAL-AC-013 a PENDING cell blocks activation until LB-06 replaces it
 * with APPLIES or N/A:<decision-receipt-ref>; until then each row's controls
 * must hold as if the cells applied (AC-002 no partial effect, AC-003
 * isolation, AC-007 redaction, AC-011 signal ownership, AC-012 mutation proof).
 *
 * This spec moves no cell; AC-008 (WCAG 2.2 AA) is a rendered portal
 * obligation outside backend/src and is not claimed here.
 */
import 'reflect-metadata';
import { CanActivate, ExecutionContext, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { PrismaService } from '../../prisma/prisma.service';
import {
  GLOBAL_AC_CELLS,
  evaluateActivationApplicability,
} from '../graph-institution-model-policy-helper';
import {
  AuthorityFieldGuard,
  AuthorityFieldPolicy,
} from './authority-field.guard';
import {
  encodeCsvCell,
  validateHeaderValue,
  validateNavigationUrl,
} from './context-encoders.helper';
import {
  HeaderPolicy,
  ObservedResponse,
  evaluateResponseHeaders,
} from './header-policy.helper';
import { RedirectAllowlistService } from './redirect-allowlist.service';
import {
  SECURITY_CONTENT_RUNBOOK,
  SECURITY_CONTENT_SIGNALS,
  SECURITY_CONTENT_SIGNAL_OWNERSHIP,
} from './security-content.signals';

const NOW = new Date('2026-11-26T00:00:00Z');
const HOSTILE = 'S79-H0STILE-9a2e';
const OTHER_TENANT = '0f0f0f0f-1111-4222-8333-944444444444';

const errorCode = (e: unknown): string | undefined => {
  const r = (e as { getResponse?: () => unknown }).getResponse?.();
  return r && typeof r === 'object' ? (r as { code?: string }).code : undefined;
};

class Probe {
  @AuthorityFieldPolicy({ reviewedExemptions: [] })
  handle() {
    return true;
  }
}

/** Nest's own HTTP execution context over one raw body for the Probe handler. */
function httpContext(body: unknown): ExecutionContext {
  return new ExecutionContextHost(
    [{ body }, {}, {}],
    Probe,
    Probe.prototype.handle,
  );
}

/** A PrismaService whose only reachable delegate is the redirect allowlist read. */
function prismaWith(findMany: jest.Mock): PrismaService {
  const prisma: PrismaService = Object.create(PrismaService.prototype);
  Object.defineProperty(prisma, 'redirect_allowlist', { value: { findMany } });
  return prisma;
}

/** Load `load()` with `target` replaced by `factory()` (rule removed). */
function loadMutant<T>(
  target: string,
  factory: () => unknown,
  load: () => T,
): T {
  let out: T | undefined;
  jest.isolateModules(() => {
    jest.doMock(target, factory);
    out = load();
  });
  jest.dontMock(target);
  if (out === undefined) throw new Error(`mutant for ${target} did not load`);
  return out;
}

function captureWarnings(): string[] {
  const lines: string[] = [];
  jest
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation((...args: unknown[]) => {
      lines.push(
        args
          .map((a) => (typeof a === 'string' ? a : JSON.stringify(a)))
          .join(' '),
      );
    });
  return lines;
}

/** The register cells FR-017 states for each of the three owned rows. */
function registerCells(): Record<string, string> {
  return Object.fromEntries(GLOBAL_AC_CELLS.map((cell) => [cell, 'PENDING']));
}

describe('feature 79 FR-017 NOT_PROVEN (LB-06 has not replaced the PENDING BP_GLOBAL_AC_001..012 cells, and AC-008 WCAG 2.2 AA is not exercised) row proof (S79)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('BP-GLOBAL-AC-013 a PENDING cell blocks activation of every FR-017 NOT_PROVEN (this proves the gate only; LB-06 has not replaced the PENDING BP_GLOBAL_AC_001..012 cells) row until each cell carries a reviewed N/A decision receipt; bare or missing cells never read as satisfied', () => {
    const verdict = evaluateActivationApplicability(registerCells());
    expect(verdict.activatable).toBe(false);
    expect(verdict.blockers.map((b) => [b.cell, b.reason])).toEqual(
      GLOBAL_AC_CELLS.map((cell) => [cell, 'PENDING']),
    );

    // Settling eleven cells leaves the last PENDING cell blocking on its own.
    const almost = Object.fromEntries(
      GLOBAL_AC_CELLS.map((cell) => [cell, `N/A:LB-06-receipt-${cell}`]),
    );
    almost.BP_GLOBAL_AC_008 = 'PENDING';
    expect(evaluateActivationApplicability(almost)).toEqual({
      activatable: false,
      blockers: [{ cell: 'BP_GLOBAL_AC_008', reason: 'PENDING' }],
    });

    // N/A is never inferred: no receipt, a blank cell or an unknown token blocks.
    for (const [raw, reason] of [
      ['N/A', 'NA_WITHOUT_DECISION_RECEIPT'],
      ['N/A:', 'NA_WITHOUT_DECISION_RECEIPT'],
      ['', 'MISSING'],
      ['DONE', 'PENDING'],
    ] as const) {
      const cells = { ...almost, BP_GLOBAL_AC_008: raw };
      expect(evaluateActivationApplicability(cells).blockers).toEqual([
        { cell: 'BP_GLOBAL_AC_008', reason },
      ]);
    }
    const withoutCell = Object.fromEntries(
      Object.entries(almost).filter(([cell]) => cell !== 'BP_GLOBAL_AC_008'),
    );
    expect(evaluateActivationApplicability(withoutCell).blockers).toEqual([
      { cell: 'BP_GLOBAL_AC_008', reason: 'MISSING' },
    ]);

    // Only a reviewed disposition on every cell clears the gate.
    expect(
      evaluateActivationApplicability({
        ...almost,
        BP_GLOBAL_AC_008: 'N/A:LB-06-receipt-008',
      }),
    ).toEqual({ activatable: true, blockers: [] });
  });

  it('BP-BLUEPRINT-0422-001 FR-017 NOT_PROVEN (LB-06 has not replaced the PENDING BP_GLOBAL_AC_001..012 cells; AC-008 and AC-011 not exercised here) AC-002/AC-003/AC-007/AC-012: a body naming another tenant, school or role is refused before the handler, the refusal and log never echo the value, and removing the field rule lets the attack through', () => {
    const reflector = new Reflector();
    const attacks: unknown[] = [
      { displayName: 'Ama', tenant_id: OTHER_TENANT },
      { displayName: 'Ama', nested: { school_id: OTHER_TENANT } },
      { displayName: 'Ama', items: [{ role: HOSTILE }] },
      JSON.parse(`{"displayName":"Ama","__proto__":{"isAdmin":"${HOSTILE}"}}`),
    ];
    type GuardCtor = new (r: Reflector) => CanActivate;
    const runPipeline = (
      Guard: GuardCtor,
      body: unknown,
      domain: jest.Mock,
    ): string | undefined => {
      try {
        new Guard(reflector).canActivate(httpContext(body));
        domain(body);
        return undefined;
      } catch (e) {
        return errorCode(e) ?? 'THREW';
      }
    };

    const warnings = captureWarnings();
    const domain = jest.fn();
    for (const body of attacks) {
      expect(runPipeline(AuthorityFieldGuard as GuardCtor, body, domain)).toBe(
        'SECURITY.FIELD.NOT_ALLOWED',
      );
    }
    expect(domain).not.toHaveBeenCalled();
    expect(warnings.length).toBeGreaterThanOrEqual(attacks.length);
    for (const line of warnings) {
      expect(line).toContain(SECURITY_CONTENT_SIGNALS.inputRejected);
      expect(line).not.toContain(OTHER_TENANT);
      expect(line).not.toContain(HOSTILE);
    }
    // A legitimate body still reaches the domain exactly once.
    expect(
      runPipeline(
        AuthorityFieldGuard as GuardCtor,
        { displayName: 'Ama' },
        domain,
      ),
    ).toBeUndefined();
    expect(domain).toHaveBeenCalledTimes(1);

    // AC-012: the guard with findAuthorityFields removed admits the tenant field.
    const Mutant = loadMutant(
      './authority-fields.helper',
      () => ({
        ...jest.requireActual('./authority-fields.helper'),
        findAuthorityFields: () => [],
      }),
      () =>
        (
          jest.requireActual('./authority-field.guard') as {
            AuthorityFieldGuard: GuardCtor;
          }
        ).AuthorityFieldGuard,
    );
    const mutantDomain = jest.fn();
    expect(runPipeline(Mutant, attacks[0], mutantDomain)).toBeUndefined();
    expect(mutantDomain).toHaveBeenCalledWith(attacks[0]);
  });

  it('BP-BLUEPRINT-0423-001 FR-017 NOT_PROVEN (LB-06 has not replaced the PENDING BP_GLOBAL_AC_001..012 cells; AC-003 and AC-008 not exercised here) AC-002/AC-007/AC-011: hostile redirects are refused before any effect with a payload-free owned signal, and javascript URLs, formula cells and CR/LF header values fail safely', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        surface: 'portal',
        origin: 'https://portal.example.org',
        path_prefix: '/reset-password',
      },
    ]);
    const service = new RedirectAllowlistService(prismaWith(findMany));
    const warnings = captureWarnings();
    const follow = jest.fn();
    const pipeline = async (target: string) =>
      follow(await service.assertRedirectAllowed(target, 'portal', NOW));

    for (const target of [
      `https://portal.example.org.evil.example/reset-password?t=${HOSTILE}`,
      `https://portal.example.org@evil.example/${HOSTILE}`,
      `//evil.example/${HOSTILE}`,
      `javascript:alert('${HOSTILE}')`,
      `https://portal.example.org/reset-password\r\nSet-Cookie: ${HOSTILE}`,
    ]) {
      let code: string | undefined;
      await pipeline(target).catch((e: unknown) => {
        code = errorCode(e);
      });
      expect({ target, code }).toEqual({
        target,
        code: 'SECURITY.REDIRECT.NOT_ALLOWED',
      });
    }
    expect(follow).not.toHaveBeenCalled();
    expect(warnings).toHaveLength(5);
    for (const line of warnings) {
      expect(JSON.parse(line).event).toBe(
        SECURITY_CONTENT_SIGNALS.redirectRefused,
      );
      expect(line).not.toContain(HOSTILE);
      expect(line).not.toContain('evil.example');
    }
    await pipeline('https://portal.example.org/reset-password');
    expect(follow).toHaveBeenCalledWith(
      'https://portal.example.org/reset-password',
    );

    // AC-011: the refusal signal has an accountable owner and runbook row.
    expect(SECURITY_CONTENT_SIGNAL_OWNERSHIP.redirectRefused).toMatchObject({
      emitter: 'RedirectAllowlistService',
      runbook: SECURITY_CONTENT_RUNBOOK,
      runbookSection: 'Signals',
    });
    expect(
      SECURITY_CONTENT_SIGNAL_OWNERSHIP.redirectRefused.owner.trim(),
    ).not.toBe('');

    // Per-context handling fails safely (FR-007).
    expect(validateNavigationUrl('javascript:alert(1)')).toEqual({
      ok: false,
      reason: 'disallowed_scheme',
    });
    expect(validateNavigationUrl('data:text/html,<script>')).toMatchObject({
      ok: false,
    });
    expect(validateHeaderValue('a\r\nSet-Cookie: x=1')).toEqual({
      ok: false,
      reason: 'control_character',
    });
    const cell = encodeCsvCell('=HYPERLINK("https://evil.example")');
    expect(cell.ok && cell.value.startsWith('"=')).toBe(false);
  });

  it('BP-BLUEPRINT-0424-001 FR-017 NOT_PROVEN (LB-06 has not replaced the PENDING BP_GLOBAL_AC_001..012 cells; AC-003, AC-007, AC-008 and AC-011 not exercised here) AC-002/AC-012: a sensitive response without no-store or with a broad provider origin fails the header policy, and removing the evaluator rule lets it pass', () => {
    const API = 'https://api.example.org';
    const policy: HeaderPolicy = {
      surface: 'portal',
      environment: 'production',
      firstPartyOrigins: [API],
      approvedProviderOrigins: [],
      requireCsp: true,
      hstsPreloadApproved: false,
      allowViolationReporting: false,
    };
    const csp =
      "default-src 'self'; script-src 'self' 'nonce-n1'; style-src 'self'; " +
      `connect-src 'self' ${API}; img-src 'self' data:; ` +
      "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'";
    const good: Record<string, string> = {
      'cross-origin-embedder-policy': 'credentialless',
      'content-security-policy': csp,
      'strict-transport-security': 'max-age=86400',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'permissions-policy': 'camera=()',
      'cache-control': 'no-store',
    };
    const observe = (headers: Record<string, string>): ObservedResponse => ({
      url: 'https://portal.example.org/dashboard',
      status: 200,
      kind: 'success',
      sensitive: true,
      headers,
    });
    const reasons = (
      headers: Record<string, string>,
      evaluate = evaluateResponseHeaders,
    ): string[] => {
      const d = evaluate(observe(headers), policy);
      return d.outcome === 'pass' ? [] : d.violations.map((v) => v.reason);
    };

    expect(reasons(good)).toEqual([]);
    const missingNoStore = { ...good, 'cache-control': 'private, max-age=60' };
    const broadOrigin = {
      ...good,
      'content-security-policy': csp.replace(
        `${API};`,
        `${API} https://*.supabase.co;`,
      ),
    };
    expect(reasons(missingNoStore)).toContain('missing_no_store');
    expect(reasons(broadOrigin)).toContain('wildcard_source');

    // AC-012: drop each rule's violations and the attack passes.
    const without =
      (rule: string): typeof evaluateResponseHeaders =>
      (r, p) => {
        const d = evaluateResponseHeaders(r, p);
        if (d.outcome === 'pass') return d;
        const left = d.violations.filter((v) => v.reason !== rule);
        return left.length === 0
          ? { outcome: 'pass' }
          : { outcome: 'fail', violations: left };
      };
    expect(reasons(missingNoStore, without('missing_no_store'))).toEqual([]);
    expect(reasons(broadOrigin, without('wildcard_source'))).toEqual([]);
  });
});
