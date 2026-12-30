import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import type { SsePayload, SseEventType } from '@/hooks/useRealtimeEvents';

type Handler = (event: SsePayload) => void;

const h = vi.hoisted(() => ({
  user: { id: 'u1' } as { id: string } | null,
  lastOptions: null as { handlers: Record<string, Handler>; enabled: boolean } | null,
}));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: h.user }) }));
vi.mock('@/hooks/useRealtimeEvents', () => ({
  useRealtimeEvents: (options: { handlers: Record<string, Handler>; enabled: boolean }) => {
    h.lastOptions = options;
  },
}));

import { RealtimeToast } from '@/components/common/RealtimeToast';

const emit = (type: SseEventType, payload: Record<string, unknown>) => {
  const event: SsePayload = { type, payload, timestamp: '2026-03-01T10:00:00Z', entityType: 'test', entityId: 'e1' };
  act(() => {
    h.lastOptions?.handlers[type](event);
  });
};

describe('RealtimeToast', () => {
  beforeEach(() => {
    h.user = { id: 'u1' };
    h.lastOptions = null;
  });

  it('subscribes to the four realtime event types only when signed in, and shows nothing until an event arrives', () => {
    const { container } = render(<RealtimeToast />);
    expect(h.lastOptions?.enabled).toBe(true);
    expect(Object.keys(h.lastOptions?.handlers ?? {}).sort()).toEqual(['attendance_update', 'grade_posted', 'new_message', 'new_notification']);
    expect(container.textContent).toBe('');
  });

  it('does not enable the subscription without a signed-in user', () => {
    h.user = null;
    render(<RealtimeToast />);
    expect(h.lastOptions?.enabled).toBe(false);
  });

  it('shows a message toast with its subject and closes it on the close button', () => {
    render(<RealtimeToast />);
    emit('new_message', { subject: 'Fees due' });
    expect(screen.getByRole('alert')).toHaveTextContent('New message: Fees due');
    fireEvent.click(screen.getByRole('button', { name: /close/i }));
    expect(screen.queryByText('New message: Fees due')).not.toBeInTheDocument();
  });

  it('uses fallback copy when an event carries no title or subject', () => {
    render(<RealtimeToast />);
    emit('grade_posted', {});
    expect(screen.getByRole('alert')).toHaveTextContent('A new grade has been posted');
    emit('new_notification', { title: 'Report cards ready' });
    expect(screen.getByRole('alert')).toHaveTextContent('Report cards ready');
  });
});
