import { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { UnsavedInputGuardProvider } from '@/components/unsaved-input/UnsavedInputGuardProvider';
import { useGuardedLeave, useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import type { AllowLeaveNavigation } from '@/components/unsaved-input/UnsavedInputContext';

function TokenScreen({
  finish,
  remember,
}: {
  finish: Promise<void>;
  remember: (allow: AllowLeaveNavigation) => void;
}) {
  const [value, setValue] = useState('');
  useUnsavedInputGuard(value.length > 0);
  const guard = useGuardedLeave();
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <>
      <p data-testid="token-path">{location.pathname}</p>
      <input aria-label="Token draft" value={value} onChange={(e) => setValue(e.target.value)} />
      <button onClick={() => navigate('/late')}>Late navigation</button>
      <button
        onClick={() =>
          void guard(async (allow) => {
            remember(allow);
            await finish;
            allow(() => {
              navigate('/authorized');
              navigate('/unrelated', { replace: true });
            });
          })
        }
      >
        Deferred authorized navigation
      </button>
    </>
  );
}

describe('R3 action-owned one-use navigation tokens', () => {
  it('authorizes the explicit post-await navigation once, not a second replacement or later reuse', async () => {
    let finish = () => {};
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    let saved: AllowLeaveNavigation = () => {
      throw new Error('Action did not start');
    };
    render(
      <MemoryRouter initialEntries={['/editor']}>
        <UnsavedInputGuardProvider>
          <TokenScreen
            finish={pending}
            remember={(allow) => {
              saved = allow;
            }}
          />
        </UnsavedInputGuardProvider>
      </MemoryRouter>
    );
    fireEvent.change(screen.getByLabelText('Token draft'), {
      target: { value: 'Retain mounted input' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Deferred authorized navigation' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await act(async () => {
      finish();
    });
    expect(screen.getByTestId('token-path')).toHaveTextContent('/authorized');
    expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByLabelText('Token draft')).toHaveValue('Retain mounted input');
    act(() =>
      saved(() => {
        fireEvent.click(screen.getByRole('button', { name: 'Late navigation' }));
      })
    );
    expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
    expect(screen.getByTestId('token-path')).toHaveTextContent('/authorized');
  });
});
