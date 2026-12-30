import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const nav = vi.hoisted(() => ({ navigate: vi.fn() }));
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => nav.navigate };
});

import { AcceptInvitationError } from '@/pages/AcceptInvitationError';
import {
  GENERIC_INVALID_INVITATION_MESSAGE,
  GENERIC_INVALID_INVITATION_TITLE,
} from '@/pages/acceptInvitationViews.helpers';

describe('AcceptInvitationError', () => {
  beforeEach(() => nav.navigate.mockReset());

  it('shows the one generic invalid-link title and message, never the caller-supplied reason', () => {
    render(<AcceptInvitationError error="This invitation was revoked by Jane" />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(GENERIC_INVALID_INVITATION_TITLE);
    expect(screen.getByRole('alert')).toHaveTextContent(GENERIC_INVALID_INVITATION_MESSAGE);
    expect(screen.queryByText(/revoked by Jane/)).toBeNull();
  });

  it('routes "Contact Support" to /contact and "Go to sign in" to /auth', () => {
    render(<AcceptInvitationError />);
    fireEvent.click(screen.getByRole('button', { name: 'Contact Support' }));
    fireEvent.click(screen.getByRole('button', { name: 'Go to sign in' }));
    expect(nav.navigate.mock.calls).toEqual([['/contact'], ['/auth']]);
  });
});
