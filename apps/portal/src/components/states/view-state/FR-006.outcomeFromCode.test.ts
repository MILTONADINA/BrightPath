/**
 * FR-006 (BP-UX-STATE-MODEL-001, AC BP-UX-STATE-MODEL-AC-002): responses map
 * by registered `code`, never by HTTP status; the seven outcome rows and the
 * five side states each have a distinct safe action; an unknown code fails
 * closed with no repeat.
 */
import { describe, it, expect } from 'vitest';
import {
  CODE_TO_OUTCOME,
  OUTCOME_TABLE_ROWS,
  outcomeFromCode,
  outcomeFromResponse,
  type ResponseLike,
} from './outcomeFromCode';
import {
  OUTCOME_SAFE_ACTION,
  OUTCOME_TO_VIEW_STATE,
  SIDE_VIEW_STATES,
  UI_OUTCOME_CLASSES,
  VIEW_STATE_SAFE_ACTION,
} from './viewState';
import { SAFE_ACTION_LABEL } from './viewStatePresentation';

describe('FR-006 code-only outcome mapping', () => {
  it('separates the two 503 outcomes by code: release guard vs provider degradation', () => {
    const release = outcomeFromResponse({
      kind: 'response',
      ok: false,
      body: { statusCode: 503, error: 'Service Unavailable', code: 'RELEASE_AUTHORITY_UNAVAILABLE' },
    });
    const provider = outcomeFromResponse({
      kind: 'response',
      ok: false,
      body: { statusCode: 503, error: 'Service Unavailable', code: 'PROVIDER.SERVICE.DEGRADED' },
    });
    expect(release.state).toBe('disabled');
    expect(release.safeAction).toBe('explain_unavailable_no_retry');
    expect(provider.state).toBe('provider_degraded');
    expect(provider.safeAction).toBe('wait_and_reconcile');
    expect(release.safeAction).not.toBe(provider.safeAction);
  });

  it('ignores HTTP status entirely: same status, different codes, different actions', () => {
    const a = outcomeFromCode('AUTH.SESSION.REQUIRED');
    const b = outcomeFromCode('AUTH.AUTHORITY.REVOKED');
    expect(a.safeAction).toBe('sign_in_keep_draft');
    expect(b.safeAction).toBe('lock_quarantine_purge_then_redirect');
  });

  it('maps every code of each spec-table row to that row', () => {
    expect(OUTCOME_TABLE_ROWS.length).toBeGreaterThan(0);
    for (const row of OUTCOME_TABLE_ROWS) {
      for (const code of row.codes) {
        const o = outcomeFromCode(code);
        expect(o.outcome).toBe(row.outcome);
        expect(o.code).toBe(code);
      }
    }
  });

  it('covers every code in the table with exactly one row', () => {
    const rowCodes = OUTCOME_TABLE_ROWS.flatMap((r) => r.codes);
    expect(new Set(rowCodes).size).toBe(rowCodes.length);
    expect(new Set(rowCodes)).toEqual(new Set(Object.keys(CODE_TO_OUTCOME)));
  });

  it('gives no two outcome rows the same UI action or button label', () => {
    const actions = OUTCOME_TABLE_ROWS.map((r) => outcomeFromCode(r.codes[0]).safeAction);
    expect(new Set(actions).size).toBe(OUTCOME_TABLE_ROWS.length);
    const labels = actions.map((a) => SAFE_ACTION_LABEL[a]).filter((l): l is string => l !== null);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('keeps the five side states on distinct safe actions (ambiguous mapping signal stays zero)', () => {
    const actions = SIDE_VIEW_STATES.map((s) => VIEW_STATE_SAFE_ACTION[s]);
    expect(new Set(actions).size).toBe(SIDE_VIEW_STATES.length);
  });

  it('mirrors the backend safe action for every outcome class', () => {
    expect(UI_OUTCOME_CLASSES.length).toBeGreaterThan(0);
    for (const o of UI_OUTCOME_CLASSES) {
      expect(VIEW_STATE_SAFE_ACTION[OUTCOME_TO_VIEW_STATE[o]]).toBe(OUTCOME_SAFE_ACTION[o]);
    }
  });

  it('fails an unknown or missing mutation code closed, with no repeat', () => {
    for (const code of ['SOMETHING.NEW', '', null, undefined, 'toString', '__proto__']) {
      const o = outcomeFromCode(code as string | null | undefined, 'mutation');
      expect(o.state).toBe('error');
      expect(o.safeAction).toBe('none_fail_closed');
      expect(o.allowsRepeat).toBe(false);
      expect(o.outcome).toBe('unknown');
    }
  });

  it('lets only a read be re-read after an unknown failure', () => {
    const o = outcomeFromCode('SOMETHING.NEW', 'read');
    expect(o.state).toBe('error');
    expect(o.safeAction).toBe('retry_read');
    expect(o.allowsRepeat).toBe(true);
  });

  it('never offers a repeat for indeterminate, provider-degraded, disabled or revoked', () => {
    for (const code of [
      'OUTCOME.STATE.INDETERMINATE',
      'IDEMPOTENCY_OUTCOME_INDETERMINATE',
      'PROVIDER.SERVICE.DEGRADED',
      'RELEASE.OPERATION.DISABLED',
      'AUTH.AUTHORITY.REVOKED',
    ]) {
      expect(outcomeFromCode(code).allowsRepeat).toBe(false);
    }
  });

  it('treats a lost mutation response as indeterminate, not failed or saved', () => {
    const lost: ResponseLike = { kind: 'transport_failure' };
    const m = outcomeFromResponse(lost, 'mutation');
    expect(m.state).toBe('indeterminate');
    expect(m.allowsRepeat).toBe(false);
    const r = outcomeFromResponse(lost, 'read');
    expect(r.state).toBe('error');
    expect(r.safeAction).toBe('retry_read');
  });

  it('reads a 2xx carrying the indeterminate code as indeterminate, not committed', () => {
    const o = outcomeFromResponse({ kind: 'response', ok: true, body: { code: 'OUTCOME.STATE.INDETERMINATE' } });
    expect(o.state).toBe('indeterminate');
  });

  it('presents an uncoded successful mutation as committed and an uncoded failure as fail-closed', () => {
    expect(outcomeFromResponse({ kind: 'response', ok: true, body: { id: 'x' } }).state).toBe('committed');
    expect(outcomeFromResponse({ kind: 'response', ok: true, body: { code: 'MATH101' } }).state).toBe('committed');
    const failed = outcomeFromResponse({ kind: 'response', ok: false, body: 'Bad Gateway' });
    expect(failed.state).toBe('error');
    expect(failed.allowsRepeat).toBe(false);
  });
});
