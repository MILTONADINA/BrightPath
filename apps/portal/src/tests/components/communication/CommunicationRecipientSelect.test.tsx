import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/components/communication/hooks/useCommunicationDialog', () => ({
  getCommunicationIcon: (type: string) => `icon-${type}`,
  useCommunicationDialog: vi.fn(),
}));

vi.mock('@mui/icons-material/CheckCircle', () => ({ default: (props: any) => <span data-testid="check-circle-icon" {...props} /> }));
vi.mock('@mui/icons-material/Chat', () => ({ default: (props: any) => <span data-testid="chat-icon" {...props} /> }));
vi.mock('@mui/icons-material/Mail', () => ({ default: (props: any) => <span data-testid="mail-icon" {...props} /> }));
vi.mock('@mui/icons-material/People', () => ({ default: (props: any) => <span data-testid="people-icon" {...props} /> }));
vi.mock('@mui/icons-material/Search', () => ({ default: (props: any) => <span data-testid="search-icon" {...props} /> }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, ...props }: any) => (
    <input data-testid="input" value={value} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div data-testid="select">{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span data-testid="select-value">{placeholder}</span>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="select-content" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid={`select-item-${value}`} {...props}>{children}</div>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ id, checked, onCheckedChange, ...props }: any) => (
    <input type="checkbox" id={id} checked={checked} onChange={(e) => onCheckedChange?.(e.target.checked)} data-testid={`checkbox-${id}`} {...props} />
  ),
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, value, onValueChange }: any) => <div data-testid="tabs">{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabs-list" {...props}>{children}</div>,
  TabsTrigger: ({ children, value, ...props }: any) => <button data-testid={`tabs-trigger-${value}`} {...props}>{children}</button>,
  TabsContent: ({ children, value, ...props }: any) => <div data-testid={`tabs-content-${value}`} {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div data-testid="scroll-area" {...props}>{children}</div>,
}));

import { CommunicationRecipientSelect } from '@/components/communication/CommunicationRecipientSelect';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  formData: { type: 'email', subject: '', body: '', recipients: { students: [], parents: [], staff: [] } } as any,
  recipientTab: 'groups',
  setRecipientTab: vi.fn(),
  searchQuery: '',
  setSearchQuery: vi.fn(),
  selectedClass: '',
  setSelectedClass: vi.fn(),
  selectedDepartment: '',
  setSelectedDepartment: vi.fn(),
  classes: [],
  departments: [],
  getTotalRecipients: () => 0,
  getFilteredStudents: () => [],
  getFilteredParents: () => [],
  getFilteredStaff: () => [],
  handleRecipientChange: vi.fn(),
  handleSelectAll: vi.fn(),
  handleSelectByClass: vi.fn(),
  handleSelectByDepartment: vi.fn(),
};

describe('CommunicationRecipientSelect', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<CommunicationRecipientSelect {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Select Recipients heading', () => {
    wrap(<CommunicationRecipientSelect {...defaultProps} />);
    expect(screen.getByText('Select Recipients')).toBeTruthy();
  });

  it('shows total selected count badge', () => {
    wrap(<CommunicationRecipientSelect {...defaultProps} />);
    expect(screen.getByText('0 selected')).toBeTruthy();
  });

  it('renders Groups and Individuals tabs', () => {
    wrap(<CommunicationRecipientSelect {...defaultProps} />);
    expect(screen.getByTestId('tabs-trigger-groups')).toBeTruthy();
    expect(screen.getByTestId('tabs-trigger-individuals')).toBeTruthy();
  });

  it('renders Quick Select buttons in groups tab', () => {
    wrap(<CommunicationRecipientSelect {...defaultProps} />);
    expect(screen.getByText('All Students')).toBeTruthy();
    expect(screen.getByText('All Parents')).toBeTruthy();
    expect(screen.getByText('All Staff')).toBeTruthy();
  });

  it('shows non-zero selected count', () => {
    const props = { ...defaultProps, getTotalRecipients: () => 5 };
    wrap(<CommunicationRecipientSelect {...props} />);
    expect(screen.getByText('5 selected')).toBeTruthy();
  });

  it('shows students section in individuals tab', () => {
    const props = { ...defaultProps, recipientTab: 'individuals' };
    wrap(<CommunicationRecipientSelect {...props} />);
    const matches = screen.getAllByText(/Students/);
    expect(matches.length).toBeGreaterThan(0);
  });

  it('renders flat student and staff recipient fields returned by the backend', () => {
    const props = {
      ...defaultProps,
      recipientTab: 'individuals',
      getFilteredStudents: () => [{
        id: 'student-row', recipient_id: 'student-profile', full_name: 'Kofi Mensah', admission_number: 'ADM-7',
      }],
      getFilteredStaff: () => [{
        id: 'staff-row', recipient_id: 'staff-profile', full_name: 'Amina Yusuf', staff_number: 'ST-9',
      }],
    } as any;

    wrap(<CommunicationRecipientSelect {...props} />);

    expect(screen.getByText('Kofi Mensah')).toBeTruthy();
    expect(screen.getByText('ADM-7')).toBeTruthy();
    expect(screen.getByText('Amina Yusuf')).toBeTruthy();
    expect(screen.getByText('ST-9')).toBeTruthy();
  });

  // R32-08: the backend exposes no class/department recipient-resolution route,
  // so the two group-add controls must be honestly disabled (they previously
  // fired a guaranteed-404 that was silently swallowed — dead controls).
  it('disables "Add Class Students" when a class is selected (no backend group route)', () => {
    const handleSelectByClass = vi.fn();
    const props = {
      ...defaultProps,
      classes: [{ id: 'c1', name: 'Grade 1' }] as any,
      selectedClass: 'c1',
      handleSelectByClass,
    };
    wrap(<CommunicationRecipientSelect {...props} />);
    const btn = screen.getByText('Add Class Students').closest('button');
    expect(btn).toBeTruthy();
    expect((btn as HTMLButtonElement).disabled).toBe(true);
  });

  it('disables "Add Department Staff" when a department is selected (no backend group route)', () => {
    const handleSelectByDepartment = vi.fn();
    const props = {
      ...defaultProps,
      departments: [{ id: 'd1', name: 'Science' }] as any,
      selectedDepartment: 'd1',
      handleSelectByDepartment,
    };
    wrap(<CommunicationRecipientSelect {...props} />);
    const btn = screen.getByText('Add Department Staff').closest('button');
    expect(btn).toBeTruthy();
    expect((btn as HTMLButtonElement).disabled).toBe(true);
  });
});
