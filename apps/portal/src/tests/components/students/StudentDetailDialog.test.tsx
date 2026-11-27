import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, defaultValue }: any) => <div data-defaultvalue={defaultValue}>{children}</div>,
  TabsList: ({ children }: any) => <div role="tablist">{children}</div>,
  TabsTrigger: ({ children, value }: any) => <button role="tab" data-value={value}>{children}</button>,
  TabsContent: ({ children, value }: any) => <div data-tabcontent={value}>{children}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div>{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h3>{children}</h3>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-variant={variant}>{children}</span>,
}));

vi.mock('@/components/ui/avatar', () => ({
  Avatar: ({ children }: any) => <div data-testid="avatar">{children}</div>,
  AvatarImage: ({ src, alt }: any) => <img src={src} alt={alt} />,
  AvatarFallback: ({ children }: any) => <span data-testid="avatar-fallback">{children}</span>,
}));

import { StudentDetailDialog } from '@/components/students/StudentDetailDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockStudent = {
  id: 'student1',
  admission_number: 'ADM001',
  admission_date: '2024-01-15',
  current_status: 'active',
  guardian_name: 'Jane Doe',
  guardian_phone: '+254700000002',
  guardian_email: 'jane@example.com',
  guardian_relationship: 'Mother',
  medical_info: 'No known allergies',
  profile: {
    full_name: 'John Doe',
    email: 'john@school.com',
    phone: '+254700000001',
    date_of_birth: '2010-05-15',
    gender: 'male',
    address: '123 Main St, Nairobi',
    avatar_url: null,
  },
  enrollments: [{ id: 'enr-1', class_id: 'cls-1', classes: { id: 'cls-1', name: 'Form 1A' } }],
} as any;

describe('StudentDetailDialog', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('renders dialog when open=true with student', () => {
    wrap(<StudentDetailDialog open={true} onOpenChange={vi.fn()} student={mockStudent} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('does not render when student is null', () => {
    wrap(<StudentDetailDialog open={true} onOpenChange={vi.fn()} student={null} />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('does not render when open=false', () => {
    wrap(<StudentDetailDialog open={false} onOpenChange={vi.fn()} student={mockStudent} />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });

  it('shows Student Details title', () => {
    wrap(<StudentDetailDialog open={true} onOpenChange={vi.fn()} student={mockStudent} />);
    expect(screen.getByText('Student Details')).toBeTruthy();
  });

  it('shows student full name', () => {
    wrap(<StudentDetailDialog open={true} onOpenChange={vi.fn()} student={mockStudent} />);
    expect(screen.getAllByText('John Doe').length).toBeGreaterThan(0);
  });

  it('shows admission number', () => {
    wrap(<StudentDetailDialog open={true} onOpenChange={vi.fn()} student={mockStudent} />);
    expect(screen.getByText('ADM001')).toBeTruthy();
  });

  it('shows status badge', () => {
    wrap(<StudentDetailDialog open={true} onOpenChange={vi.fn()} student={mockStudent} />);
    expect(screen.getByText('active')).toBeTruthy();
  });

  it('renders avatar', () => {
    wrap(<StudentDetailDialog open={true} onOpenChange={vi.fn()} student={mockStudent} />);
    expect(screen.getByTestId('avatar')).toBeTruthy();
  });

  it('renders avatar initials from full name', () => {
    wrap(<StudentDetailDialog open={true} onOpenChange={vi.fn()} student={mockStudent} />);
    expect(screen.getByTestId('avatar-fallback')).toBeTruthy();
    expect(screen.getByTestId('avatar-fallback').textContent).toBe('JD');
  });

  it('renders tabs for Personal, Academic, Guardian, Medical', () => {
    wrap(<StudentDetailDialog open={true} onOpenChange={vi.fn()} student={mockStudent} />);
    expect(screen.getByText('Personal')).toBeTruthy();
    expect(screen.getByText('Academic')).toBeTruthy();
    expect(screen.getByText('Guardian')).toBeTruthy();
    expect(screen.getByText('Medical')).toBeTruthy();
  });

  it('shows personal information content', () => {
    wrap(<StudentDetailDialog open={true} onOpenChange={vi.fn()} student={mockStudent} />);
    expect(screen.getByText('Personal Information')).toBeTruthy();
  });

  it('shows academic information content', () => {
    wrap(<StudentDetailDialog open={true} onOpenChange={vi.fn()} student={mockStudent} />);
    expect(screen.getByText('Academic Information')).toBeTruthy();
  });

  it('shows guardian information content', () => {
    wrap(<StudentDetailDialog open={true} onOpenChange={vi.fn()} student={mockStudent} />);
    expect(screen.getByText('Guardian Information')).toBeTruthy();
  });

  it('shows medical information content', () => {
    wrap(<StudentDetailDialog open={true} onOpenChange={vi.fn()} student={mockStudent} />);
    expect(screen.getByText('Medical Information')).toBeTruthy();
  });

  it('shows enrollment class name', () => {
    wrap(<StudentDetailDialog open={true} onOpenChange={vi.fn()} student={mockStudent} />);
    expect(screen.getByText('Form 1A')).toBeTruthy();
  });

  it('shows Not Enrolled when no enrollments', () => {
    const student = { ...mockStudent, enrollments: [] };
    wrap(<StudentDetailDialog open={true} onOpenChange={vi.fn()} student={student} />);
    expect(screen.getByText('Not Enrolled')).toBeTruthy();
  });

  it('shows medical info text', () => {
    wrap(<StudentDetailDialog open={true} onOpenChange={vi.fn()} student={mockStudent} />);
    expect(screen.getByText('No known allergies')).toBeTruthy();
  });

  it('shows guardian name', () => {
    wrap(<StudentDetailDialog open={true} onOpenChange={vi.fn()} student={mockStudent} />);
    expect(screen.getByText('Jane Doe')).toBeTruthy();
  });
});
