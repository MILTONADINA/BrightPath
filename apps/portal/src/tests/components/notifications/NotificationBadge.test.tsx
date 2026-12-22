import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

type Row = { id: string; subject: string | null; body: string | null; status: string; created_at: string; metadata?: Record<string, unknown> };

const notif = vi.hoisted(() => ({
  preview: { data: [] as Row[], isLoading: false },
  unread: { data: 0 },
  markOne: { mutate: vi.fn() },
  markAll: { mutate: vi.fn() },
  previewArgs: vi.fn(),
}));

vi.mock('@/hooks/useNotifications', () => ({
  useNotificationPreview: (limit: number) => {
    notif.previewArgs(limit);
    return notif.preview;
  },
  useUnreadNotificationsCount: () => notif.unread,
  useMarkNotificationAsRead: () => notif.markOne,
  useMarkAllNotificationsAsRead: () => notif.markAll,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, 'aria-label': ariaLabel }: { children: React.ReactNode; onClick?: React.MouseEventHandler<HTMLButtonElement>; 'aria-label'?: string }) => (
    <button type="button" onClick={onClick} aria-label={ariaLabel}>{children}</button>
  ),
}));
vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: { children: React.ReactNode }) => <span data-testid="badge">{children}</span>,
}));
vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

import { NotificationBadge } from '@/components/notifications/NotificationBadge';

const openPanel = () => fireEvent.click(screen.getByRole('button', { name: /^Notifications/ }));

describe('NotificationBadge', () => {
  beforeEach(() => {
    notif.preview = { data: [], isLoading: false };
    notif.unread = { data: 0 };
    notif.markOne.mutate.mockClear();
    notif.markAll.mutate.mockClear();
    notif.previewArgs.mockClear();
  });

  it('requests a 20-item preview and labels the bell with the unread count, capping the badge at 9+', () => {
    notif.unread = { data: 12 };
    render(<NotificationBadge />);
    expect(notif.previewArgs).toHaveBeenCalledWith(20);
    expect(screen.getByRole('button', { name: 'Notifications (12 unread)' })).toBeInTheDocument();
    expect(screen.getByTestId('badge')).toHaveTextContent('9+');
  });

  it('shows no badge and the empty message when there is nothing unread or listed', () => {
    render(<NotificationBadge />);
    expect(screen.queryByTestId('badge')).toBeNull();
    openPanel();
    expect(screen.getByText('No notifications')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Mark all read' })).toBeNull();
  });

  it('lists notifications and marks a clicked one, or all, as read', () => {
    notif.unread = { data: 1 };
    notif.preview = {
      isLoading: false,
      data: [{ id: 'n1', subject: 'Fees due', body: 'Term 2 invoice issued', status: 'pending', created_at: 'not-a-date' }],
    };
    render(<NotificationBadge />);
    openPanel();
    expect(screen.getByText('Term 2 invoice issued')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    expect(notif.markAll.mutate).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText('Fees due'));
    expect(notif.markOne.mutate).toHaveBeenCalledWith('n1');
  });

  it('shows the loading message while the preview loads', () => {
    notif.preview = { data: [], isLoading: true };
    render(<NotificationBadge />);
    openPanel();
    expect(screen.getByText('Loading notifications...')).toBeInTheDocument();
    expect(screen.queryByText('No notifications')).toBeNull();
  });
});
