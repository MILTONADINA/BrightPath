import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/teacher', () => ({}));

vi.mock('@mui/icons-material/People', () => ({ default: () => <span>people</span> }));
vi.mock('@mui/icons-material/Person', () => ({ default: () => <span>person</span> }));
vi.mock('@mui/icons-material/School', () => ({ default: () => <span>school</span> }));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <select value={value} onChange={(e) => onValueChange?.(e.target.value)}>{children}</select>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children }: any) => <label>{children}</label>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ checked, onCheckedChange }: any) => (
    <input type="checkbox" checked={checked} onChange={(e) => onCheckedChange(e.target.checked)} />
  ),
}));

import { MessageComposerRecipients } from '@/components/teacher/messages/MessageComposerRecipients';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const baseProps = {
  recipientType: 'all_parents' as const,
  setRecipientType: vi.fn(),
  selectedClassId: '',
  setSelectedClassId: vi.fn(),
  selectedRecipients: [],
  setSelectedRecipients: vi.fn(),
  teacherCourses: [{ class_id: 'c1', class_name: 'Form 1A', subject_name: 'Math' }],
  classParents: [{ id: 'p1', full_name: 'Jane Parent', email: 'jane@test.com' } as any],
  allParents: [{ id: 'p1', full_name: 'Jane Parent', email: 'jane@test.com' } as any],
};

describe('MessageComposerRecipients', () => {
  it('renders without crashing', () => {
    wrap(<MessageComposerRecipients {...baseProps} />);
    expect(screen.getByText('Recipients')).toBeTruthy();
  });

  it('shows class selector when recipientType is class', () => {
    wrap(<MessageComposerRecipients {...baseProps} recipientType="class" />);
    expect(screen.getByText('Select Class')).toBeTruthy();
  });

  it('shows parent count message when recipientType is class', () => {
    wrap(<MessageComposerRecipients {...baseProps} recipientType="class" />);
    expect(screen.getByText(/parent\(s\) will receive/i)).toBeTruthy();
  });

  it('shows individual parent checkboxes when recipientType is individual', () => {
    wrap(<MessageComposerRecipients {...baseProps} recipientType="individual" />);
    expect(screen.getByText('Jane Parent (jane@test.com)')).toBeTruthy();
  });

  it('does not show class selector for all_parents', () => {
    wrap(<MessageComposerRecipients {...baseProps} recipientType="all_parents" />);
    expect(screen.queryByText('Select Class')).toBeNull();
  });

  it('does not show individual list for all_parents', () => {
    wrap(<MessageComposerRecipients {...baseProps} recipientType="all_parents" />);
    expect(screen.queryByText('Select Recipients')).toBeNull();
  });

  it('calls setSelectedRecipients when checkbox checked', () => {
    const setSelectedRecipients = vi.fn();
    wrap(
      <MessageComposerRecipients
        {...baseProps}
        recipientType="individual"
        setSelectedRecipients={setSelectedRecipients}
      />
    );
    const checkbox = screen.getByRole('checkbox');
    fireEvent.click(checkbox);
    expect(setSelectedRecipients).toHaveBeenCalled();
  });

  it('shows courses in class selector dropdown', () => {
    wrap(<MessageComposerRecipients {...baseProps} recipientType="class" />);
    expect(screen.getByText('Form 1A - Math')).toBeTruthy();
  });
});
