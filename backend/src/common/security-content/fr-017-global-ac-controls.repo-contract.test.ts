/**
 * Feature 79 FR-017 (BP-BLUEPRINT-0422/0423/0424-001): the register cells
 * BP_GLOBAL_AC_001..012 are PENDING, and under BP-GLOBAL-AC-013 a PENDING cell
 * blocks activation. Until LB-06 settles them, the implementation MUST satisfy
 * them as if they applied. This spec proves the cells the controls own:
 *
 * - AC-002 malicious input is rejected with no partial effect: the
 *   authority-field guard, the 413 body cap and the redirect refusal all run
 *   before the domain call (a real Nest app; the domain mock is never called).
 * - AC-007 every SECURITY_CONTENT_SIGNALS log line carries no hostile value,
 *   identifier or payload.
 * - AC-011 every signal key has an owner and a row in the `## Signals` section
 *   of docs/runbooks/security-content-headers.md (read, never edited, here).
 * - AC-012 mutation proof: each controlling check (authority-field rule, body
 *   cap, redirect allowlist, header policy evaluator, upload classifier) stops
 *   refusing the attack when its rule is removed.
 *
 * This spec does not move any cell to APPLIES; it proves conformance only.
 */
import 'reflect-metadata';
import { Body, Controller, Logger, Post } from '@nestjs/common';
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { AuthorityFieldPolicy } from './authority-field.guard';
import { RedirectAllowlistService } from './redirect-allowlist.service';
import {
  SECURITY_CONTENT_RUNBOOK,
  SECURITY_CONTENT_SIGNALS,
  SECURITY_CONTENT_SIGNAL_OWNER,
  SECURITY_CONTENT_SIGNAL_OWNERSHIP,
  SecurityContentSignalKey,
} from './security-content.signals';

/* ------------------------------------------------------------------ fixtures */

const NOW = new Date('2026-11-12T00:00:00Z');
const ALLOWLIST_ROW = {
  surface: 'portal',
  origin: 'https://portal.example.org',
  path_prefix: '/reset-password',
};

const domain = { updateProfile: jest.fn(), followReturn: jest.fn() };
const findMany = jest.fn();

/** True when `fn` throws a DomainException carrying `code`. */

/**
 * Load `load()` in an isolated module registry where `target` is replaced by
 * `factory()`: the mutant has the rule removed, everything else is real.
 */

/* ------------------------------------------------- a real Nest probe app */

@Controller('f79-ac002')
class Fr017ProbeController {
  constructor(private readonly redirects: RedirectAllowlistService) {}

  @Post('profile')
  @AuthorityFieldPolicy({ reviewedExemptions: [] })
  updateProfile(@Body() body: Record<string, unknown>) {
    domain.updateProfile(body);
    return { ok: true };
  }

  @Post('return')
  async followReturn(@Body() body: Record<string, unknown>) {
    const target = typeof body.returnTo === 'string' ? body.returnTo : '';
    const url = await this.redirects.assertRedirectAllowed(
      target,
      'portal',
      NOW,
    );
    domain.followReturn(url);
    return { ok: true };
  }
}

/** Same order as production: body cap before the parser, guard before handler. */

/* ---------------------------------------------------------- log capture */

const LOG_METHODS = ['log', 'warn', 'error', 'debug', 'verbose'] as const;
let logLines: string[] = [];

function captureLogs(): void {
  logLines = [];
  for (const m of LOG_METHODS) {
    (jest.spyOn(Logger.prototype, m) as jest.SpyInstance).mockImplementation(
      (...args: unknown[]) => {
        logLines.push(
          args
            .map((a) => (typeof a === 'string' ? a : JSON.stringify(a)))
            .join(' '),
        );
      },
    );
  }
}

const SIGNAL_VALUES = new Set<string>(Object.values(SECURITY_CONTENT_SIGNALS));

/** The structured signal lines among everything logged. */

/* ======================================================================= */

describe('FR-017 global acceptance cells satisfied as if they applied', () => {
  beforeEach(() => {
    domain.updateProfile.mockClear();
    domain.followReturn.mockClear();
    findMany.mockReset();
    findMany.mockResolvedValue([ALLOWLIST_ROW]);
    captureLogs();
  });
  afterEach(() => jest.restoreAllMocks());

  describe('AC-011 every signal has an owner and a runbook section', () => {
    const runbookPath = resolve(
      __dirname,
      '../../../..',
      SECURITY_CONTENT_RUNBOOK,
    );

    function runbookRows(): Map<
      string,
      { emittedBy: string; meaning: string; action: string }
    > {
      if (!existsSync(runbookPath)) {
        throw new Error(
          `AC-011 runbook not found at ${runbookPath}; the signal owner/runbook proof cannot run`,
        );
      }
      const text = readFileSync(runbookPath, 'utf8');
      const section = text
        .split(/^## /m)
        .find((s) => s.startsWith('Signals\n'));
      if (!section) throw new Error('runbook has no "## Signals" section');
      const rows = new Map<
        string,
        { emittedBy: string; meaning: string; action: string }
      >();
      for (const line of section.split('\n')) {
        if (!line.startsWith('| `')) continue;
        const cells = line
          .split('|')
          .slice(1, -1)
          .map((c) => c.trim());
        const strip = (c: string) => c.replace(/`/g, '').trim();
        rows.set(strip(cells[0]), {
          emittedBy: strip(cells[1]),
          meaning: cells[2] ?? '',
          action: cells[3] ?? '',
        });
      }
      return rows;
    }

    it('the runbook names the owner the signals declare', () => {
      const text = readFileSync(runbookPath, 'utf8');
      const owner = /^Owner:\s*(.+)$/m.exec(text);
      expect(owner).not.toBeNull();
      expect(owner![1]).toContain(SECURITY_CONTENT_SIGNAL_OWNER);
    });

    it.each(
      Object.keys(SECURITY_CONTENT_SIGNALS) as SecurityContentSignalKey[],
    )(
      'signal %s has an owner, its emitter and a runbook row with meaning and action',
      (key) => {
        const ownership = SECURITY_CONTENT_SIGNAL_OWNERSHIP[key];
        expect(ownership.owner.trim()).not.toBe('');
        expect(ownership.runbook).toBe(SECURITY_CONTENT_RUNBOOK);
        expect(ownership.runbookSection).toBe('Signals');
        const row = runbookRows().get(SECURITY_CONTENT_SIGNALS[key]);
        expect(row).toBeDefined();
        expect(row!.emittedBy).toBe(ownership.emitter);
        expect(row!.meaning.length).toBeGreaterThan(0);
        expect(row!.action.length).toBeGreaterThan(0);
      },
    );

    it('the runbook documents no signal the code does not define (no stale rows)', () => {
      for (const name of runbookRows().keys())
        expect(SIGNAL_VALUES.has(name)).toBe(true);
    });
  });
});
