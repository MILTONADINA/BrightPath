import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter, Link, useLocation, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import { UnsavedInputGuardProvider } from '@/components/unsaved-input/UnsavedInputGuardProvider';
import { useUnsavedInputGuard, useGuardedLeave } from '@/hooks/useUnsavedInputGuard';

beforeAll(() => {
  // The portal test setup replaces window.location with a static object, so BrowserRouter
  // would never see a navigation. Read the live jsdom URL, which pushState/back update.
  Object.defineProperty(window, 'location', {
    configurable: true,
    get: () => new URL(document.URL),
  });
});

function Editor({ initial = '' }: { initial?: string }) {
  const [draft, setDraft] = useState(initial);
  const navigate = useNavigate();
  const location = useLocation();
  useUnsavedInputGuard(draft !== initial);
  const guardedLeave = useGuardedLeave();
  return (
    <main>
      <p data-testid="path">{location.pathname}</p>
      <label>
        Draft
        <input aria-label="Draft" value={draft} onChange={(e) => setDraft(e.target.value)} />
      </label>
      <Link to="/other">Go to other</Link>
      <button type="button" onClick={() => navigate('/programmatic')}>
        Navigate in code
      </button>
      <button type="button" onClick={() => navigate(-1)}>
        Back in code
      </button>
      <button type="button" onClick={() => navigate(99)}>
        Beyond last entry
      </button>
      <button type="button" onClick={() => navigate(1)}>
        Next in code
      </button>
      <button type="button" onClick={() => navigate(-99)}>
        Before first entry
      </button>
      <button
        type="button"
        onClick={() =>
          void guardedLeave(async () => {
            navigate('/signed-out');
          })
        }
      >
        Sign out
      </button>
      <button type="button" onClick={() => setDraft(initial)}>
        Reset
      </button>
    </main>
  );
}

function Other() {
  const location = useLocation();
  return (
    <>
      <p data-testid="path">{location.pathname}</p>
      <Link to="/editor">Back to editor</Link>
    </>
  );
}

function renderApp(initial = '') {
  return render(
    <BrowserRouter>
      <UnsavedInputGuardProvider>
        <EditorRoutes initial={initial} />
      </UnsavedInputGuardProvider>
    </BrowserRouter>
  );
}

function EditorRoutes({ initial }: { initial: string }) {
  const location = useLocation();
  return location.pathname === '/' || location.pathname === '/editor' ? (
    <Editor initial={initial} />
  ) : (
    <Other />
  );
}

function typeDraft(value: string) {
  fireEvent.change(screen.getByLabelText('Draft'), { target: { value } });
}

describe('UnsavedInputGuard', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/editor');
  });

  it('shows a dialog and keeps the draft when a link is followed with typed input', async () => {
    renderApp();
    typeDraft('half-typed mark');
    fireEvent.click(screen.getByRole('link', { name: 'Go to other' }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(screen.getByTestId('path')).toHaveTextContent('/editor');
    expect(screen.getByLabelText('Draft')).toHaveValue('half-typed mark');
  });

  it('makes Stay the default action and keeps the input', async () => {
    renderApp();
    typeDraft('half-typed mark');
    fireEvent.click(screen.getByRole('button', { name: 'Navigate in code' }));

    const stay = await screen.findByRole('button', { name: 'Stay on this page' });
    await waitFor(() => expect(stay).toHaveFocus());
    fireEvent.click(stay);

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByTestId('path')).toHaveTextContent('/editor');
    expect(screen.getByLabelText('Draft')).toHaveValue('half-typed mark');
  });

  it('discards the input and leaves when Leave is chosen', async () => {
    renderApp();
    typeDraft('half-typed mark');
    fireEvent.click(screen.getByRole('button', { name: 'Navigate in code' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));

    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/programmatic'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('intercepts programmatic back navigation too', async () => {
    window.history.replaceState(null, '', '/editor');
    renderApp();
    typeDraft('half-typed mark');
    fireEvent.click(screen.getByRole('button', { name: 'Back in code' }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByLabelText('Draft')).toHaveValue('half-typed mark');
  });

  it.each(['Beyond last entry', 'Before first entry', 'Next in code'])(
    'guards native Back after confirming the no-op traversal %s',
    async (button) => {
      window.history.replaceState({ idx: 0 }, '', '/other');
      window.history.pushState({ idx: 1 }, '', '/editor');
      renderApp();
      typeDraft('still unsaved after no-op');
      fireEvent.click(screen.getByRole('button', { name: button }));
      fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(screen.getByLabelText('Draft')).toHaveValue('still unsaved after no-op');

      await act(async () => window.history.back());

      expect(await screen.findByRole('dialog')).toBeInTheDocument();
      await waitFor(() => expect(new URL(document.URL).pathname).toBe('/editor'));
      expect(screen.getByTestId('path')).toHaveTextContent('/editor');
      expect(screen.getByLabelText('Draft')).toHaveValue('still unsaved after no-op');
      fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    }
  );

  it('expires consent when the intended traversal emits no popstate', async () => {
    window.history.replaceState({ idx: 0 }, '', '/other');
    window.history.pushState({ idx: 1 }, '', '/editor');
    renderApp();
    typeDraft('draft after silent no-op');
    fireEvent.click(screen.getByRole('button', { name: 'Back in code' }));
    const go = vi.spyOn(window.history, 'go').mockImplementationOnce(() => undefined);
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    expect(go).toHaveBeenCalledWith(-1);
    go.mockRestore();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 1100));
    });
    expect(screen.queryByRole('dialog')).toBeNull();

    await act(async () => window.history.back());
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await waitFor(() => expect(new URL(document.URL).pathname).toBe('/editor'));
    expect(screen.getByLabelText('Draft')).toHaveValue('draft after silent no-op');
  });

  it('reconfirms input authored after traversal consent but before its popstate', async () => {
    window.history.replaceState({ idx: 0 }, '', '/other');
    window.history.pushState({ idx: 1 }, '', '/editor');
    renderApp();
    typeDraft('acknowledged');
    fireEvent.click(screen.getByRole('button', { name: 'Back in code' }));
    const go = vi.spyOn(window.history, 'go').mockImplementationOnce(() => undefined);
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    expect(go).toHaveBeenCalledWith(-1);
    go.mockRestore();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    typeDraft('new traversal generation');
    await act(async () => window.history.go(-1));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await waitFor(() => expect(new URL(document.URL).pathname).toBe('/editor'));
    expect(screen.getByLabelText('Draft')).toHaveValue('new traversal generation');
  });

  it('allows the confirmed programmatic Back to reach only its intended entry', async () => {
    window.history.replaceState({ idx: 0 }, '', '/other');
    window.history.pushState({ idx: 1 }, '', '/editor');
    renderApp();
    typeDraft('confirmed back');
    fireEvent.click(screen.getByRole('button', { name: 'Back in code' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/other'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.queryByLabelText('Draft')).toBeNull();
  });

  it('does not warn when nothing is typed or the draft is back to its saved value', async () => {
    renderApp();
    fireEvent.click(screen.getByRole('link', { name: 'Go to other' }));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/other'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('does not warn once the typed value is reverted to the saved value', async () => {
    renderApp('saved');
    typeDraft('saved and then edited');
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    fireEvent.click(screen.getByRole('link', { name: 'Go to other' }));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/other'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('guards a sign-out path the same way', async () => {
    renderApp();
    typeDraft('half-typed mark');
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('path')).toHaveTextContent('/editor');

    fireEvent.click(screen.getByRole('button', { name: 'Leave and discard' }));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/signed-out'));
  });

  it('marks the page for the browser tab-close prompt only while input is unsaved', () => {
    renderApp();
    const clean = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(clean);
    expect(clean.defaultPrevented).toBe(false);

    typeDraft('half-typed mark');
    const dirty = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(dirty);
    expect(dirty.defaultPrevented).toBe(true);
  });

  it('warns on browser back and keeps the page and input', async () => {
    renderApp();
    fireEvent.click(screen.getByRole('link', { name: 'Go to other' }));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/other'));
    fireEvent.click(screen.getByRole('link', { name: 'Back to editor' }));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/editor'));

    typeDraft('half-typed mark');
    await act(async () => {
      window.history.back();
    });

    expect(await screen.findByRole('dialog', {}, { timeout: 3000 })).toBeInTheDocument();
    expect(screen.getByTestId('path')).toHaveTextContent('/editor');
    expect(screen.getByLabelText('Draft')).toHaveValue('half-typed mark');
  });

  it('warns on browser forward, restores the dirty entry, and only traverses on Leave', async () => {
    window.history.replaceState({ idx: 1 }, '', '/editor');
    window.history.pushState({ idx: 2 }, '', '/other');
    await act(async () => {
      window.history.back();
    });
    await waitFor(() => expect(new URL(document.URL).pathname).toBe('/editor'));
    renderApp();
    typeDraft('forward draft');
    await act(async () => {
      window.history.forward();
    });
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await waitFor(() => expect(new URL(document.URL).pathname).toBe('/editor'));
    expect(screen.getByLabelText('Draft')).toHaveValue('forward draft');
    fireEvent.click(screen.getByRole('button', { name: 'Leave and discard' }));
    await waitFor(() => expect(screen.getByTestId('path')).toHaveTextContent('/other'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
