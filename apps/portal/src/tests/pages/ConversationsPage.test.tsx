/**
 * Regression tests for ConversationsPage (R9-26).
 * The "New Message" dialog previously omitted any recipient picker, so every
 * conversation was created with an empty counterparty. It must now render a
 * recipient selector and require a recipient before sending.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

const mockCreate = vi.fn();
let mockRecipients: any[] = [];
vi.mock('@/hooks/useConversations', () => ({
  useConversations: () => ({ data: [], isLoading: false }),
  useUnreadMessageCount: () => ({ data: 0 }),
  useAvailableTeachers: () => ({ data: mockRecipients }),
  useCreateConversation: () => ({ mutate: mockCreate, isPending: false }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1' },
    roles: [{ role: 'parent' }],
    hasRole: (role: string) => role === 'parent',
  }),
}));

vi.mock('@/components/ui/card', () => ({ Card: ({ children }: any) => <div>{children}</div> }));
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => (
    <button onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));
vi.mock('@/components/ui/badge', () => ({ Badge: ({ children }: any) => <span>{children}</span> }));
vi.mock('@/components/ui/input', () => ({ Input: (props: any) => <input {...props} /> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children }: any) => <label>{children}</label> }));
vi.mock('@/components/ui/textarea', () => ({ Textarea: (props: any) => <textarea {...props} /> }));
// A minimal Select that exposes a native control wired to onValueChange.
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange }: any) => (
    <select aria-label="recipient-select" onChange={(e: any) => onValueChange(e.target.value)}>
      <option value="" />
      {children}
    </select>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: () => null,
}));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: any) => <div>{children}</div>,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogTrigger: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/pages/messaging/ConversationList', () => ({ ConversationList: () => <div data-testid="list" /> }));
vi.mock('@/pages/messaging/MessageThread', () => ({ MessageThread: () => <div /> }));

import ConversationsPage from '@/pages/messaging/ConversationsPage';

describe('ConversationsPage (R9-26)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRecipients = [
      { id: 'teacher-1', first_name: 'Ada', last_name: 'Lovelace', email: 'ada@x.io' },
    ];
  });

  it('renders a recipient picker populated from available recipients', () => {
    render(<ConversationsPage />);
    expect(screen.getByText("Communicate with your child's teachers")).toBeInTheDocument();
    expect(screen.getByLabelText('recipient-select')).toBeInTheDocument();
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
  });

  it('keeps Send disabled until subject, message AND a recipient are set', () => {
    render(<ConversationsPage />);
    const send = screen.getByText('Send') as HTMLButtonElement;
    expect(send).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText('What is this about?'), {
      target: { value: 'Homework' },
    });
    fireEvent.change(screen.getByPlaceholderText('Type your message...'), {
      target: { value: 'Hello' },
    });
    // Still disabled — no recipient chosen yet (the core R9-26 defect).
    expect(send).toBeDisabled();

    fireEvent.change(screen.getByLabelText('recipient-select'), {
      target: { value: 'teacher-1' },
    });
    expect(send).not.toBeDisabled();
  });

  it('submits the chosen recipient (never an empty counterparty)', () => {
    render(<ConversationsPage />);
    fireEvent.change(screen.getByPlaceholderText('What is this about?'), {
      target: { value: 'Homework' },
    });
    fireEvent.change(screen.getByPlaceholderText('Type your message...'), {
      target: { value: 'Hello' },
    });
    fireEvent.change(screen.getByLabelText('recipient-select'), {
      target: { value: 'teacher-1' },
    });
    fireEvent.click(screen.getByText('Send'));

    expect(mockCreate).toHaveBeenCalledTimes(1);
    // Parent role -> teacher_id carries the chosen recipient, not "".
    expect(mockCreate.mock.calls[0][0]).toMatchObject({ teacher_id: 'teacher-1' });
    expect(mockCreate.mock.calls[0][0].teacher_id).not.toBe('');
  });
});
