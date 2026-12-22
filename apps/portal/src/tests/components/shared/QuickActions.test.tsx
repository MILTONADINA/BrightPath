import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

const nav = vi.hoisted(() => ({ navigate: vi.fn(), roles: [] as string[] }));

vi.mock('react-router-dom', () => ({ useNavigate: () => nav.navigate }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ hasRole: (role: string) => nav.roles.includes(role) }),
}));

type Slot = { children?: React.ReactNode };
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: Slot) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: Slot) => <div>{children}</div>,
  CardDescription: ({ children }: Slot) => <p>{children}</p>,
  CardHeader: ({ children }: Slot) => <div>{children}</div>,
  CardTitle: ({ children }: Slot) => <h3>{children}</h3>,
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick }: Slot & { onClick?: () => void }) => <button type="button" onClick={onClick}>{children}</button>,
}));

import { QuickActions } from '@/components/shared/QuickActions';

const titles = () => screen.getAllByRole('button').map((b) => b.querySelector('span')?.textContent);

describe('QuickActions', () => {
  beforeEach(() => {
    nav.navigate.mockClear();
  });

  it('shows all five actions to an admin and navigates to the chosen route', () => {
    nav.roles = ['admin'];
    render(<QuickActions />);
    expect(screen.getByRole('heading', { name: 'Quick Actions' })).toBeInTheDocument();
    expect(titles()).toEqual(['Invite Users', 'Manage Subjects', 'View Subscription', 'Add Students', 'View Calendar']);
    fireEvent.click(screen.getByRole('button', { name: /Manage Subjects/ }));
    expect(nav.navigate).toHaveBeenCalledWith('/admin/subjects');
  });

  it('shows a teacher only the calendar action', () => {
    nav.roles = ['teacher'];
    render(<QuickActions />);
    expect(titles()).toEqual(['View Calendar']);
    fireEvent.click(screen.getByRole('button', { name: /View Calendar/ }));
    expect(nav.navigate).toHaveBeenCalledWith('/calendar');
  });

  it('renders nothing for a role with no permitted action', () => {
    nav.roles = ['student'];
    const { container } = render(<QuickActions />);
    expect(container).toBeEmptyDOMElement();
  });
});
