import { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UnsavedInputGuardProvider } from '@/components/unsaved-input/UnsavedInputGuardProvider';
import {
  useForcedLeave,
  useGuardedLeave,
  useUnsavedInputGuard,
} from '@/hooks/useUnsavedInputGuard';
import { toast } from 'sonner';

vi.mock('sonner', () => ({ toast: { warning: vi.fn() } }));

function Screen({ finish }: { finish: Promise<void> }) {
  const [draft, setDraft] = useState('');
  useUnsavedInputGuard(draft.length > 0);
  const guard = useGuardedLeave();
  return (
    <section>
      <input
        aria-label="First screen draft"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <button
        onClick={() =>
          void guard(async () => {
            await finish;
          })
        }
      >
        Confirmed asynchronous action
      </button>
    </section>
  );
}
function OtherScreen() {
  const [draft, setDraft] = useState('');
  const navigate = useNavigate();
  const force = useForcedLeave();
  useUnsavedInputGuard(draft.length > 0);
  return (
    <section>
      <input
        aria-label="Independent screen draft"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <button onClick={() => navigate('/elsewhere', { replace: true })}>
        Unrelated replacement
      </button>
      <button
        onClick={() =>
          void force(async () => {
            navigate('/signed-out', { replace: true });
          })
        }
      >
        Forced session end
      </button>
      <Link to="/elsewhere">Unrelated link</Link>
    </section>
  );
}
function mount() {
  let finish = () => {};
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  render(
    <MemoryRouter>
      <UnsavedInputGuardProvider>
        <Routes>
          <Route
            path="/"
            element={
              <>
                <Screen finish={pending} />
                <OtherScreen />
              </>
            }
          />
          <Route path="/elsewhere" element={<p>Elsewhere</p>} />
          <Route path="/signed-out" element={<p>Signed out</p>} />
        </Routes>
      </UnsavedInputGuardProvider>
    </MemoryRouter>
  );
  return finish;
}
async function confirmAction() {
  fireEvent.change(screen.getByLabelText('First screen draft'), {
    target: { value: 'First edit' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Confirmed asynchronous action' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  fireEvent.change(screen.getByLabelText('Independent screen draft'), {
    target: { value: 'Independent edit' },
  });
}

describe('R3 independently authored probes', () => {
  beforeEach(() => vi.clearAllMocks());
  it('an unresolved confirmed action must not authorize unrelated route loss', async () => {
    const finish = mount();
    await confirmAction();
    fireEvent.click(screen.getByRole('button', { name: 'Unrelated replacement' }));
    expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByLabelText('Independent screen draft')).toHaveValue('Independent edit');
    await act(async () => {
      finish();
    });
    fireEvent.click(screen.getByRole('link', { name: 'Unrelated link' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    expect(await screen.findByText('Elsewhere')).toBeInTheDocument();
  });
  it('forced session end still tears down immediately during a confirmed asynchronous action', async () => {
    const finish = mount();
    await confirmAction();
    fireEvent.click(screen.getByRole('button', { name: 'Forced session end' }));
    expect(await screen.findByText('Signed out')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByLabelText('Independent screen draft')).toBeNull();
    expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining('was not saved'));
    await act(async () => {
      finish();
    });
  });
  it('consent to a non-session action must not hide a later forced loss notice for an already dirty screen', async () => {
    const finish = mount();
    fireEvent.change(screen.getByLabelText('Independent screen draft'), {
      target: { value: 'Already dirty before consent' },
    });
    await confirmAction();
    expect(toast.warning).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Forced session end' }));
    expect(await screen.findByText('Signed out')).toBeInTheDocument();
    expect(toast.warning).toHaveBeenCalledTimes(1);
    expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining('was not saved'));
    await act(async () => {
      finish();
    });
  });
});
