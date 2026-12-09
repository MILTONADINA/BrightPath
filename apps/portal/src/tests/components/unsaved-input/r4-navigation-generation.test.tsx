import { useState } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { UnsavedInputGuardProvider } from '@/components/unsaved-input/UnsavedInputGuardProvider';
import {
  useForcedLeave,
  useGuardedLeave,
  useUnsavedInputGuard,
} from '@/hooks/useUnsavedInputGuard';

function Draft({ label }: { label: string }) {
  const [value, setValue] = useState('');
  useUnsavedInputGuard(value !== '', value);
  return (
    <>
      <input aria-label={label} value={value} onChange={(e) => setValue(e.target.value)} />
      <button onClick={() => setValue('Programmatic generation')}>Replace {label}</button>
    </>
  );
}

function Editor({ finish, forced }: { finish: Promise<void>; forced: boolean }) {
  const guard = useGuardedLeave();
  const force = useForcedLeave();
  const navigate = useNavigate();
  return (
    <>
      <Draft label="Acknowledged draft" />
      <Draft label="New draft" />
      <button
        onClick={() =>
          void (forced ? force : guard)(async (allow) => {
            await finish;
            allow(() => navigate('/done', { replace: true }));
          })
        }
      >
        Start action
      </button>
    </>
  );
}

function mount(forced = false) {
  let finish = () => {};
  const pending = new Promise<void>((resolve) => {
    finish = resolve;
  });
  render(
    <MemoryRouter>
      <UnsavedInputGuardProvider>
        <Routes>
          <Route path="/" element={<Editor finish={pending} forced={forced} />} />
          <Route path="/done" element={<p>Navigation completed</p>} />
        </Routes>
      </UnsavedInputGuardProvider>
    </MemoryRouter>
  );
  return async () => {
    await act(async () => finish());
  };
}
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const start = () => fireEvent.click(screen.getByRole('button', { name: 'Start action' }));
async function consent() {
  fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
}
async function expectRetained(label: string, value: string) {
  expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
  expect(screen.queryByText('Navigation completed')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByLabelText(label)).toHaveValue(value);
}

describe('R4 acknowledged navigation generations', () => {
  it('reconfirms input authored after an ordinary action started clean', async () => {
    const finish = mount();
    start();
    expect(screen.queryByRole('dialog')).toBeNull();
    type('New draft', 'Written while waiting');
    await finish();
    await expectRetained('New draft', 'Written while waiting');
  });
  it('reconfirms a new dirty registration after consent', async () => {
    const finish = mount();
    type('Acknowledged draft', 'Old input');
    start();
    await consent();
    type('New draft', 'Not acknowledged');
    await finish();
    await expectRetained('New draft', 'Not acknowledged');
  });
  it('reconfirms a newer edit in the same already-dirty registration', async () => {
    const finish = mount();
    type('Acknowledged draft', 'Old input');
    start();
    await consent();
    type('Acknowledged draft', 'New generation');
    await finish();
    expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
    await consent();
    expect(await screen.findByText('Navigation completed')).toBeInTheDocument();
  });
  it('reconfirms non-input-event edits reported by a registered generation key', async () => {
    const finish = mount();
    type('Acknowledged draft', 'Old input');
    start();
    await consent();
    fireEvent.click(screen.getByRole('button', { name: 'Replace Acknowledged draft' }));
    await finish();
    await expectRetained('Acknowledged draft', 'Programmatic generation');
  });
  it('does not reconfirm an unchanged generation after consent', async () => {
    const finish = mount();
    type('Acknowledged draft', 'Old input');
    start();
    await consent();
    await finish();
    expect(await screen.findByText('Navigation completed')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('forced teardown still wins over input authored during its await', async () => {
    const finish = mount(true);
    start();
    type('New draft', 'Security teardown must not wait for me');
    await finish();
    expect(await screen.findByText('Navigation completed')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
