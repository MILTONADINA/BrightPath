import type { ReactNode } from 'react';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect } from 'vitest';
import { renderWithLeaveProbe } from './guarded-screen-harness';

/** Exercise the real page boundary, including Stay and an explicit discard. */
export async function expectGuardedReplacement({
  page,
  prepare,
  dirty,
  replace,
  retained,
  discarded,
}: {
  page: ReactNode;
  prepare: () => Promise<void>;
  dirty: () => void | Promise<void>;
  replace: () => void;
  retained: () => void;
  discarded: () => void;
}) {
  renderWithLeaveProbe(page);
  await prepare();
  await dirty();
  replace();
  expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Leave this page?' })).toBeNull()
  );
  retained();
  replace();
  fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
  await waitFor(discarded);
  await waitFor(() =>
    expect(screen.queryByRole('dialog', { name: 'Leave this page?' })).toBeNull()
  );
}
