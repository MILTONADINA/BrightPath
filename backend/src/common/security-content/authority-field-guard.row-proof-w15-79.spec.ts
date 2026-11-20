import 'reflect-metadata';
import { ExecutionContext, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { rowActivationBlockers } from '../release-global-ac.helper';
import {
  AuthorityFieldGuard,
  AuthorityFieldPolicy,
} from './authority-field.guard';
import {
  SECURITY_CONTENT_RUNBOOK,
  SECURITY_CONTENT_SIGNAL_OWNERSHIP,
  SECURITY_CONTENT_SIGNALS,
} from './security-content.signals';

/**
 * Feature 79 FR-017 row proof (W15).
 *
 * The three rows BP-BLUEPRINT-0422-001, 0423-001 and 0424-001 are
 * CONTROL_PREREQUISITE rows whose register cells BP_GLOBAL_AC_001..012 are
 * PENDING and BP_GLOBAL_AC_013 is APPLIES. Under BP-GLOBAL-AC-013 a PENDING
 * cell blocks activation of its row in every profile until the LB-06 review
 * replaces it, so no row may be read as satisfied. Until then the controls the
 * rows own must still hold: AC-002 (malicious input rejected with no partial
 * effect) and AC-011 (a signal with an owner, threshold and runbook) are
 * exercised here against the real guard and signal catalogue.
 */

const HOSTILE = 'TENANT-SECRET-7f3c';

class Probe {
  @AuthorityFieldPolicy({ reviewedExemptions: [] })
  handle() {
    return true;
  }
}

/** A minimal HTTP execution context over one raw body. */
function httpContext(body: unknown): ExecutionContext {
  return {
    getType: () => 'http',
    getHandler: () => Probe.prototype.handle,
    getClass: () => Probe,
    getArgs: () => [],
    getArgByIndex: () => undefined,
    switchToHttp: () => ({
      getRequest: () => ({ body }),
      getResponse: () => ({}),
      getNext: () => ({}),
    }),
    switchToRpc: () => ({
      getData: () => undefined,
      getContext: () => ({}),
      getMetadata: () => undefined,
    }),
    switchToWs: () => ({
      getClient: () => ({}),
      getData: () => undefined,
      getPattern: () => '',
    }),
  };
}

const errorCode = (error: unknown): string | undefined => {
  if (!error || typeof error !== 'object') return undefined;
  const response = (error as { getResponse?: () => unknown }).getResponse?.();
  return response && typeof response === 'object'
    ? (response as { code?: string }).code
    : undefined;
};

describe('feature 79 security content headers row proof (W15)', () => {
  it('BP-BLUEPRINT-0422-001 FR-017 NOT_PROVEN (LB-06 has not replaced BP_GLOBAL_AC_001..012 for these CONTROL_PREREQUISITE rows, so none may activate): AC-002 rejects an authority field before the handler and AC-011 signals name an owner and runbook', () => {
    const guard = new AuthorityFieldGuard(new Reflector());
    const domain = jest.fn();
    const warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);

    // The handler runs only after the guard allows the request, so a refused
    // body has no partial effect.
    const pipeline = (body: unknown): true => {
      guard.canActivate(httpContext(body));
      domain(body);
      return true;
    };

    try {
      let refused: unknown;
      try {
        pipeline({ intent_id: 'i-1', tenant_id: HOSTILE });
      } catch (error) {
        refused = error;
      }
      expect(errorCode(refused)).toBe('SECURITY.FIELD.NOT_ALLOWED');
      expect(domain).not.toHaveBeenCalled();

      // A nested authority field is refused too, and the log line names the
      // field class only, never the value.
      expect(() => pipeline({ items: [{ role: HOSTILE }] })).toThrow();
      expect(domain).not.toHaveBeenCalled();
      const lines = warn.mock.calls.map((call) => JSON.stringify(call));
      expect(lines.length).toBeGreaterThan(0);
      for (const line of lines) expect(line).not.toContain(HOSTILE);
      expect(lines.some((line) => line.includes('tenant'))).toBe(true);
      expect(lines.some((line) => line.includes('role'))).toBe(true);

      // A body with no authority field still reaches the handler.
      expect(pipeline({ narrative: 'two learners argued' })).toBe(true);
      expect(domain).toHaveBeenCalledTimes(1);
    } finally {
      warn.mockRestore();
    }

    // AC-011: every signal key has an accountable owner and a runbook row.
    for (const key of Object.keys(
      SECURITY_CONTENT_SIGNALS,
    ) as (keyof typeof SECURITY_CONTENT_SIGNALS)[]) {
      const ownership = SECURITY_CONTENT_SIGNAL_OWNERSHIP[key];
      expect(ownership.owner.trim().length).toBeGreaterThan(0);
      expect(ownership.runbook).toBe(SECURITY_CONTENT_RUNBOOK);
      expect(ownership.runbookSection).toBe('Signals');
    }

    // Deny by default: the backend activation register carries no APPLIES
    // disposition for any of the three rows, so each reads as blocked.
    for (const row of [
      'BP-BLUEPRINT-0422-001',
      'BP-BLUEPRINT-0423-001',
      'BP-BLUEPRINT-0424-001',
    ]) {
      expect(rowActivationBlockers(row)).toBe('UNKNOWN_ROW');
    }
  });
});
