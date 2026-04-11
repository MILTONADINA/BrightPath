import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useVisibility', () => ({
  useVisibility: () => ({ visibilityFlags: { canAddStudents: true, canAddStaff: true } }),
}));

vi.mock('@/components/students/AddStudentDialog', () => ({ AddStudentDialog: () => <div data-testid="addstudentdialog" /> }));
vi.mock('@/components/staff/AddStaffDialog', () => ({ AddStaffDialog: () => <div data-testid="addstaffdialog" /> }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="cardcontent" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="cardheader" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="cardtitle" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="carddescription" {...p}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...p }: any) => <button {...p}>{children}</button> }));
vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...p }: any) => <div data-testid="tabs" {...p}>{children}</div>,
  TabsContent: ({ children, ...p }: any) => <div data-testid="tabscontent" {...p}>{children}</div>,
  TabsList: ({ children, ...p }: any) => <div data-testid="tabslist" {...p}>{children}</div>,
  TabsTrigger: ({ children, ...p }: any) => <button data-testid="tabstrigger" {...p}>{children}</button>,
}));

import Enrollment from '@/pages/admin/Enrollment';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('Enrollment', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<Enrollment />);
    expect(container).toBeTruthy();
  });

  it('renders Enrollment heading', () => {
    const { getByText } = wrap(<Enrollment />);
    expect(getByText('Enrollment')).toBeTruthy();
  });

  it('renders Students and Staff tabs', () => {
    const { getByText } = wrap(<Enrollment />);
    expect(getByText('Students')).toBeTruthy();
    expect(getByText('Staff')).toBeTruthy();
  });

  it('renders Add Student button when canAddStudents is true', () => {
    const { getByText } = wrap(<Enrollment />);
    expect(getByText('Add Student')).toBeTruthy();
  });
});
