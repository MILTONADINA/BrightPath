import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const h = vi.hoisted(() => ({
  roles: [] as { role: string }[],
  navigate: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ roles: h.roles }) }));
vi.mock('react-router-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router-dom')>()),
  useNavigate: () => h.navigate,
}));

import { BottomNavigation } from '@/components/mobile/BottomNavigation';

const labels = () => within(screen.getByRole('navigation')).getAllByRole('button').map((b) => b.getAttribute('aria-label'));

describe('BottomNavigation', () => {
  beforeEach(() => {
    h.roles = [];
    h.navigate.mockReset();
  });

  it('shows all five primary destinations to an admin', () => {
    h.roles = [{ role: 'admin' }];
    render(<MemoryRouter><BottomNavigation /></MemoryRouter>);
    expect(labels()).toEqual(['Home', 'Students', 'Grades', 'Reports', 'Settings']);
  });

  it('shows a teacher Home, Students, Grades and Settings but not Reports', () => {
    h.roles = [{ role: 'teacher' }];
    render(<MemoryRouter><BottomNavigation /></MemoryRouter>);
    expect(labels()).toEqual(['Home', 'Students', 'Grades', 'Settings']);
  });

  it('shows only the unrestricted Home and Settings to a user with no roles', () => {
    render(<MemoryRouter><BottomNavigation /></MemoryRouter>);
    expect(labels()).toEqual(['Home', 'Settings']);
  });

  it('navigates to the item path when tapped', () => {
    h.roles = [{ role: 'admin' }];
    render(<MemoryRouter><BottomNavigation /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: 'Grades' }));
    expect(h.navigate).toHaveBeenCalledWith('/grades/manager');
  });
});
