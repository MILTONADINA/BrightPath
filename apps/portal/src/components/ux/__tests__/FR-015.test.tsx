/**
 * FR-015 (BP-UX-PERFORMANCE-SEMANTICS-001): performance aids never erase
 * semantics. Optimistic pending work never shows authoritative success, rows
 * keep a stable accessible identity, and a principal/tenant/school change
 * never flashes another principal's cached content.
 */
import { act, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { PendingMutationStatus } from '../PendingMutationStatus';
import { PrincipalCacheBoundary } from '../PrincipalCacheBoundary';
import { ResponsiveDataTable } from '../ResponsiveDataTable';
import { renderUx } from './ux-test-utils';

const shared = new Map<string, string>();

function Note({ who }: { who: string }) {
  const [note] = useState(() => {
    const hit = shared.get('note');
    if (hit) return hit;
    shared.set('note', `secret of ${who}`);
    return `secret of ${who}`;
  });
  return <p>{note}</p>;
}

function Switcher({ clear }: { clear: (prev: string | null, next: string | null) => void | Promise<void> }) {
  const [who, setWho] = useState('A');
  const [renders, bump] = useState(0);
  return (
    <div data-renders={renders}>
      <p data-testid="who">principal {who}</p>
      <button onClick={() => setWho('B')}>switch</button>
      <button onClick={() => bump((n) => n + 1)}>rerender</button>
      <PrincipalCacheBoundary context={{ principalId: who, tenantId: 't1', schoolId: 's1' }} clearCaches={clear}>
        <Note who={who} />
      </PrincipalCacheBoundary>
    </div>
  );
}

describe('BPA-UX-ACCESSIBILITY D3 FR-015', () => {
  it('pending work is announced politely and never labelled saved', () => {
    const { rerender } = renderUx(<PendingMutationStatus phase="pending" />);
    const region = screen.getByRole('status');
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(region).toHaveAttribute('aria-busy', 'true');
    expect(region).not.toHaveTextContent(/saved/i);
    rerender(<PendingMutationStatus phase="confirmed" />);
    expect(screen.getByRole('status')).toHaveTextContent('Saved');
    rerender(<PendingMutationStatus phase="failed" />);
    expect(screen.getByRole('status')).toHaveTextContent('Your entries are still here');
  });

  it('a principal switch never commits the previous principal cache under the new context', async () => {
    shared.clear();
    const clear = vi.fn(() => shared.clear());
    const frames: string[] = [];
    renderUx(<Switcher clear={clear} />);
    expect(await screen.findByText('secret of A')).toBeInTheDocument();
    const observer = new MutationObserver(() => frames.push(document.body.textContent ?? ''));
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    act(() => screen.getByRole('button', { name: 'switch' }).click());
    expect(await screen.findByText('secret of B')).toBeInTheDocument();
    observer.disconnect();
    expect(frames.some((f) => f.includes('principal B') && f.includes('secret of A'))).toBe(false);
    expect(clear).toHaveBeenLastCalledWith('A|t1|s1', 'B|t1|s1');
  });

  it('an async or failing clear keeps the neutral placeholder instead of stale content', async () => {
    shared.clear();
    let release: () => void = () => undefined;
    const clear = vi.fn(() => new Promise<void>((r) => (release = r)));
    renderUx(<Switcher clear={clear} />);
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByText(/secret of/)).toBeNull();
    await act(async () => release());
    await waitFor(() => expect(screen.getByText('secret of A')).toBeInTheDocument());

    const failing = () => {
      throw new Error('storage locked');
    };
    const { container } = renderUx(<PrincipalCacheBoundary context={{ principalId: 'X', tenantId: 't', schoolId: 's' }} clearCaches={failing}><p>private X</p></PrincipalCacheBoundary>);
    expect(container).not.toHaveTextContent('private X');
  });

  it('stays closed across parent re-renders while the switch clear is pending or has failed', async () => {
    shared.clear();
    let mode: 'ok' | 'throw' | 'pending' = 'ok';
    const clear = vi.fn((): void | Promise<void> => {
      if (mode === 'throw') throw new Error('storage locked');
      if (mode === 'pending') return new Promise<void>(() => undefined);
      shared.clear();
    });
    const { unmount } = renderUx(<Switcher clear={clear} />);
    expect(await screen.findByText('secret of A')).toBeInTheDocument();
    mode = 'throw';
    act(() => screen.getByRole('button', { name: 'switch' }).click());
    const callsAfterSwitch = clear.mock.calls.length;
    for (let i = 0; i < 3; i += 1) act(() => screen.getByRole('button', { name: 'rerender' }).click());
    expect(screen.getByTestId('who')).toHaveTextContent('principal B');
    expect(screen.queryByText(/secret of/)).toBeNull();
    expect(clear.mock.calls.length).toBe(callsAfterSwitch);
    unmount();

    shared.clear();
    mode = 'ok';
    renderUx(<Switcher clear={clear} />);
    expect(await screen.findByText('secret of A')).toBeInTheDocument();
    mode = 'pending';
    act(() => screen.getByRole('button', { name: 'switch' }).click());
    for (let i = 0; i < 3; i += 1) act(() => screen.getByRole('button', { name: 'rerender' }).click());
    expect(screen.queryByText(/secret of/)).toBeNull();
  });

  it('rows keep a stable identity and position across pages', () => {
    renderUx(
      <ResponsiveDataTable
        caption="Register"
        rows={[{ id: 'r-101', name: 'Amina' }, { id: 'r-102', name: 'Kofi' }]}
        getRowId={(r) => r.id}
        getRowName={(r) => r.name}
        identifierLabel="Learner"
        columns={[]}
        emptyMessage="No learners yet."
        firstRowIndex={101}
        totalRows={250}
      />,
    );
    const rows = document.querySelectorAll('tbody tr');
    expect(rows[0]).toHaveAttribute('data-row-id', 'r-101');
    expect(rows[0]).toHaveAttribute('aria-rowindex', '102');
    expect(document.querySelector('table')).toHaveAttribute('aria-rowcount', '250');
  });
});
