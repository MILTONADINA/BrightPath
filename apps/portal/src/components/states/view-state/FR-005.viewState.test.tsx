/**
 * FR-005 (BP-UX-STATE-MODEL-001, AC BP-UX-STATE-MODEL-AC-001): one explicit
 * view-state model. A load failure is error with recovery, never empty; local
 * pending work is never committed or success-coloured; conflict and
 * indeterminate expose their own recovery and survive reloads.
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  DURABLE_RECOVERY_STATES,
  VIEW_STATES,
  VIEW_STATE_SAFE_ACTION,
  presentsAsSaved,
  survivesReload,
  viewDescriptor,
  isViewState,
} from './viewState';
import { viewStateForListQuery, viewStateFromList } from './viewStateFromList';
import { VIEW_STATE_PRESENTATION } from './viewStatePresentation';
import { ViewStateBoundary } from './ViewStateBoundary';

describe('FR-005 view-state model', () => {
  it('is a closed union covering every FR-005 and Screen Requirements state', () => {
    for (const s of [
      'not_requested', 'loading', 'current', 'empty', 'stale_offline', 'error', 'local_draft',
      'pending_intent', 'committed', 'conflict', 'rejected', 'indeterminate', 'reconciling',
      'retained_for_manual_recovery', 'locked_revoked', 'disabled', 'update_required',
      'provider_degraded', 'sign_in_required',
    ]) {
      expect(isViewState(s)).toBe(true);
    }
    expect(isViewState('success')).toBe(false);
    expect(new Set(VIEW_STATES).size).toBe(VIEW_STATES.length);
  });

  it('renders a failed list read as error with re-read, never as empty', () => {
    const v = viewStateFromList({ ok: false, code: 'INTERNAL.SERVER.ERROR' });
    expect(v.state).toBe('error');
    expect(v.state).not.toBe('empty');
    expect(v.safeAction).toBe('retry_read');
    expect(v.allowsRepeat).toBe(true);
  });

  it('renders a failed read without any code as error, not empty', () => {
    expect(viewStateFromList({ ok: false }).state).toBe('error');
  });

  it('treats a 200 empty array without completeness metadata as error', () => {
    expect(viewStateFromList({ ok: true, itemCount: 0 }).state).toBe('error');
    expect(viewStateFromList({ ok: true, itemCount: 0, completeness: null }).state).toBe('error');
  });

  it('treats an incomplete scoped read as error even when it carries items', () => {
    expect(viewStateFromList({ ok: true, itemCount: 0, completeness: { complete: false } }).state).toBe('error');
    expect(viewStateFromList({ ok: true, itemCount: 7, completeness: { complete: false } }).state).toBe('error');
  });

  it('never reads a missing item count as zero', () => {
    expect(viewStateFromList({ ok: true, completeness: { complete: true } }).state).toBe('error');
  });

  it('is empty only for a complete, zero-item, successful read', () => {
    expect(viewStateFromList({ ok: true, itemCount: 0, completeness: { complete: true } }).state).toBe('empty');
    expect(viewStateFromList({ ok: true, itemCount: 3, completeness: { complete: true } }).state).toBe('current');
  });

  it('routes a failed read carrying a side-state code to that side state', () => {
    expect(viewStateFromList({ ok: false, code: 'AUTH.AUTHORITY.REVOKED' }).state).toBe('locked_revoked');
    expect(viewStateFromList({ ok: false, code: 'RELEASE_AUTHORITY_UNAVAILABLE' }).state).toBe('disabled');
  });

  it('distinguishes not requested and loading from settled states', () => {
    expect(viewStateForListQuery({ requested: false, pending: false }).state).toBe('not_requested');
    expect(viewStateForListQuery({ requested: true, pending: true }).state).toBe('loading');
    expect(viewStateForListQuery({ requested: true, pending: false }, null).state).toBe('loading');
  });

  it('presents only committed as saved', () => {
    expect(VIEW_STATES.length).toBeGreaterThan(0);
    for (const s of VIEW_STATES) {
      expect(presentsAsSaved(s)).toBe(s === 'committed');
    }
  });

  it('gives the success tone to committed only; pending is never success-coloured', () => {
    for (const s of VIEW_STATES) {
      if (s === 'committed') expect(VIEW_STATE_PRESENTATION[s].tone).toBe('success');
      else expect(VIEW_STATE_PRESENTATION[s].tone).not.toBe('success');
    }
    expect(VIEW_STATE_PRESENTATION.pending_intent.title).toBe('Waiting to sync, on this device only');
  });

  it('gives conflict and indeterminate their own recovery and keeps them across reloads', () => {
    expect(VIEW_STATE_SAFE_ACTION.conflict).toBe('show_both_versions');
    expect(VIEW_STATE_SAFE_ACTION.indeterminate).toBe('show_status_and_reconcile');
    for (const s of DURABLE_RECOVERY_STATES) expect(survivesReload(s)).toBe(true);
    expect(survivesReload('pending_intent')).toBe(true);
    expect(survivesReload('error')).toBe(false);
  });

  it('shows an error with retry and never "No records" when a list load fails', () => {
    render(<ViewStateBoundary view={viewStateFromList({ ok: false })} onRetry={() => {}} />);
    expect(screen.getByRole('heading', { name: 'Could not load this information' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.queryByText('No records')).toBeNull();
  });

  it('does not render a success colour for a pending intent', () => {
    render(<ViewStateBoundary view={viewDescriptor('pending_intent')} pendingAge="3 minutes" />);
    const panel = screen.getByTestId('view-state-panel');
    expect(panel).toHaveAttribute('data-tone', 'info');
    expect(screen.getAllByText('Waiting to sync, on this device only').length).toBeGreaterThan(0);
    expect(screen.queryByText('Saved')).toBeNull();
  });
});
