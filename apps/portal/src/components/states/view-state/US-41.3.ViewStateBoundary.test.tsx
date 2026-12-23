/**
 * US-41.3: data views show truthful local, authoritative and recovery states.
 * Independent test: a 500 on a list load shows the error state with retry, not
 * "No records"; a revoked session locks protected content before redirect.
 */
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ViewStateBoundary } from './ViewStateBoundary';
import { outcomeFromCode, outcomeFromResponse } from './outcomeFromCode';
import { viewStateFromList } from './viewStateFromList';
import { VIEW_STATES, viewDescriptor, type ViewState } from './viewState';

const Secret = () => <p>Protected learner record</p>;

function panel() {
  return screen.getByTestId('view-state-panel');
}

describe('US-41.3 ViewStateBoundary', () => {
  it('shows error with a working retry on a failed list load, never "No records"', () => {
    const onRetry = vi.fn();
    const view = viewStateFromList({ ok: false, code: 'INTERNAL.SERVER.ERROR' });
    render(
      <ViewStateBoundary view={view} onRetry={onRetry} empty={{ title: 'No records yet' }}>
        <Secret />
      </ViewStateBoundary>,
    );
    expect(panel()).toHaveAttribute('data-state', 'error');
    expect(screen.queryByText('No records yet')).toBeNull();
    expect(screen.queryByText('No records')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders the shared EmptyState only for a complete empty read', () => {
    const view = viewStateFromList({ ok: true, itemCount: 0, completeness: { complete: true } });
    render(<ViewStateBoundary view={view} empty={{ title: 'No sessions recorded for this class' }} />);
    expect(screen.getByRole('heading', { name: 'No sessions recorded for this class' })).toBeInTheDocument();
  });

  it('does not success-colour pending work and shows the device-only text', () => {
    render(<ViewStateBoundary view={viewDescriptor('pending_intent')} pendingAge="2 minutes" />);
    expect(panel()).not.toHaveAttribute('data-tone', 'success');
    expect(screen.getByRole('heading', { name: 'Waiting to sync, on this device only' })).toBeInTheDocument();
    expect(screen.getByText(/Waiting for 2 minutes/)).toBeInTheDocument();
    expect(screen.queryByTestId('view-state-icon-committed')).toBeNull();
  });

  it('gives the success tone and "Saved" only to a server-committed record', () => {
    render(<ViewStateBoundary view={outcomeFromResponse({ kind: 'response', ok: true, body: {} })} />);
    expect(panel()).toHaveAttribute('data-tone', 'success');
    expect(screen.getByRole('heading', { name: 'Saved' })).toBeInTheDocument();
  });

  it('never shows a repeat button for indeterminate, even when onRetry is passed', () => {
    const onRetry = vi.fn();
    const onCheckOutcome = vi.fn();
    render(
      <ViewStateBoundary
        view={outcomeFromCode('OUTCOME.STATE.INDETERMINATE')}
        onRetry={onRetry}
        onRefresh={onRetry}
        onCheckOutcome={onCheckOutcome}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Refresh' })).toBeNull();
    expect(panel()).not.toHaveAttribute('data-tone', 'success');
    fireEvent.click(screen.getByRole('button', { name: 'Check outcome' }));
    expect(onCheckOutcome).toHaveBeenCalledTimes(1);
    expect(onRetry).not.toHaveBeenCalled();
  });

  it('locks protected content before redirect on revocation, calling onRevoked once', () => {
    const onRevoked = vi.fn();
    const { rerender } = render(
      <ViewStateBoundary view={viewDescriptor('current')} onRevoked={onRevoked}>
        <Secret />
      </ViewStateBoundary>,
    );
    expect(screen.getByText('Protected learner record')).toBeInTheDocument();
    const locked = outcomeFromCode('AUTH.AUTHORITY.REVOKED');
    rerender(
      <ViewStateBoundary view={locked} onRevoked={() => {
        expect(screen.queryByText('Protected learner record')).toBeNull();
        onRevoked();
      }}>
        <Secret />
      </ViewStateBoundary>,
    );
    expect(screen.queryByText('Protected learner record')).toBeNull();
    expect(panel()).toHaveAttribute('data-state', 'locked_revoked');
    expect(onRevoked).toHaveBeenCalledTimes(1);
    rerender(
      <ViewStateBoundary view={locked} onRevoked={onRevoked}>
        <Secret />
      </ViewStateBoundary>,
    );
    expect(onRevoked).toHaveBeenCalledTimes(1);
  });

  it('renders the five side states with different safe actions', () => {
    const codes = [
      'AUTH.SESSION.REQUIRED',
      'AUTH.AUTHORITY.REVOKED',
      'RELEASE_AUTHORITY_UNAVAILABLE',
      'CLIENT.VERSION.UNSUPPORTED',
      'PROVIDER.SERVICE.DEGRADED',
    ];
    const seen = new Set<string>();
    for (const code of codes) {
      const { unmount } = render(
        <ViewStateBoundary
          view={outcomeFromCode(code)}
          onSignIn={() => {}}
          onUpdate={() => {}}
          onReconcile={() => {}}
          onRetry={() => {}}
        />,
      );
      const button = screen.queryByRole('button');
      seen.add(`${panel().getAttribute('data-state')}:${button?.textContent ?? 'no-button'}`);
      unmount();
    }
    expect(seen.size).toBe(5);
  });

  it('explains a disabled operation without any success or retry path', () => {
    render(<ViewStateBoundary view={outcomeFromCode('RELEASE.OPERATION.DISABLED')} onRetry={() => {}} />);
    expect(screen.getByRole('heading', { name: 'Not available in your plan or release' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('never claims failure or uses the error tone for provider degradation', () => {
    render(<ViewStateBoundary view={outcomeFromCode('PROVIDER.SERVICE.DEGRADED')} onRetry={() => {}} />);
    expect(panel()).not.toHaveAttribute('data-tone', 'error');
    expect(panel().textContent ?? '').not.toMatch(/fail/i);
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('offers no button for an unrecognised mutation response and does not call it a load failure', () => {
    render(<ViewStateBoundary view={outcomeFromCode('SOMETHING.NEW', 'mutation')} onRetry={() => {}} />);
    expect(panel()).toHaveAttribute('data-state', 'error');
    expect(screen.getByRole('heading', { name: 'We could not confirm this action' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Could not load this information' })).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('keeps unsent work mounted for a rejected mutation only when asked, and says so', () => {
    const { rerender } = render(
      <ViewStateBoundary view={viewDescriptor('rejected')} reason="The class is closed.">
        <Secret />
      </ViewStateBoundary>,
    );
    expect(screen.queryByText('Protected learner record')).toBeNull();
    expect(panel().textContent ?? '').not.toMatch(/kept/);
    rerender(
      <ViewStateBoundary view={viewDescriptor('rejected')} reason="The class is closed." retainContent>
        <Secret />
      </ViewStateBoundary>,
    );
    expect(screen.getByText('Protected learner record')).toBeInTheDocument();
    expect(screen.getByText(/Your unsent work is kept below/)).toBeInTheDocument();
    expect(screen.getByText('The class is closed.')).toBeInTheDocument();
  });

  it('never keeps content mounted for revoked or disabled, even with retainContent', () => {
    for (const code of ['AUTH.AUTHORITY.REVOKED', 'RELEASE.OPERATION.DISABLED']) {
      const { unmount } = render(
        <ViewStateBoundary view={outcomeFromCode(code)} retainContent>
          <Secret />
        </ViewStateBoundary>,
      );
      expect(screen.queryByText('Protected learner record')).toBeNull();
      unmount();
    }
  });

  it('pairs every non-current state with text and an icon, never colour alone', () => {
    const others: ViewState[] = VIEW_STATES.filter((s) => s !== 'current' && s !== 'empty' && s !== 'loading');
    expect(others.length).toBeGreaterThan(0);
    for (const s of others) {
      const { unmount } = render(<ViewStateBoundary view={viewDescriptor(s)} />);
      expect(screen.getByRole('heading')).toBeInTheDocument();
      expect(screen.getByTestId(`view-state-icon-${s}`)).toBeInTheDocument();
      unmount();
    }
  });

  it('keeps one polite live region and announces only on a state change', () => {
    const { rerender } = render(<ViewStateBoundary view={viewDescriptor('loading')} />);
    const regions = screen.getAllByRole('status');
    expect(regions).toHaveLength(1);
    const region = regions[0] as HTMLElement;
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveTextContent('Loading');
    rerender(<ViewStateBoundary view={viewDescriptor('loading')} />);
    expect(screen.getAllByRole('status')[0]).toBe(region);
    rerender(<ViewStateBoundary view={viewStateFromList({ ok: false })} />);
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(screen.getAllByRole('status')[0]).toBe(region);
    expect(within(region).getByText('Could not load this information')).toBeInTheDocument();
    rerender(<ViewStateBoundary view={outcomeFromCode('SOMETHING.NEW', 'mutation')} />);
    expect(within(region).getByText('We could not confirm this action')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
