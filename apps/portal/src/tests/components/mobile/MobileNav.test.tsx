import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

import { MobileNav } from '@/components/mobile/MobileNav';

const wrap = (path = '/dashboard') => render(<MemoryRouter initialEntries={[path]}><MobileNav /></MemoryRouter>);

describe('MobileNav', () => {
  it('shows the first four destinations as links in the bottom bar and keeps Fees in the More sheet', () => {
    wrap();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');
    expect(screen.getByRole('link', { name: 'Students' })).toHaveAttribute('href', '/students');
    expect(screen.getByRole('link', { name: 'Attendance' })).toHaveAttribute('href', '/attendance/tracker');
    expect(screen.getByRole('link', { name: 'Grades' })).toHaveAttribute('href', '/grades/manager');
    expect(screen.queryByText('Fees')).toBeNull();
  });

  it('opens the More sheet with every destination and closes it from the close button', async () => {
    wrap();
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByRole('heading', { name: 'Menu' })).toBeInTheDocument();
    expect(within(sheet).getByText('Fees').closest('a')).toHaveAttribute('href', '/finance/dashboard');
    expect(within(sheet).getAllByRole('button').map((b) => b.textContent)).toEqual(
      expect.arrayContaining(['Dashboard', 'Students', 'Attendance', 'Grades', 'Fees']),
    );

    fireEvent.click(within(sheet).getByRole('button', { name: 'Close menu' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });
});
