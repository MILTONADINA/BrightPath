import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'parent' }], hasRole: () => true, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    mocked[key] = typeof val === 'function' && /^[A-Z]/.test(key)
      ? (props: any) => <svg data-testid={`icon-${key}`} {...props} />
      : val;
  }
  return mocked;
});

// Real flat shape returned by the `/students` list endpoint
// (STUDENTS_LIST_SELECT): snake_case name fields, no `profiles`/`photo_url`
// (PII-clamped), enrolled class via student_enrollments[].class_sections.classes.name.
const mockStudents = [
  {
    id: 's1',
    admission_number: 'ADM-001',
    first_name: 'Alice',
    last_name: 'Johnson',
    student_enrollments: [{ class_sections: { classes: { name: 'Grade 5A' } } }],
  },
  {
    id: 's2',
    admission_number: 'ADM-002',
    first_name: 'Bob',
    last_name: 'Smith',
    student_enrollments: [],
  },
];

vi.mock('@/hooks/queries/useStudents', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && key.startsWith('use')) {
      mocked[key] = () => ({ data: mockStudents, isLoading: false, error: null });
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/hooks/useStudents', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && key.startsWith('use')) {
      mocked[key] = () => ({ data: mockStudents, isLoading: false, error: null });
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="card-content" {...p}>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...p }: any) => <label htmlFor={htmlFor} {...p}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, value }: any) => (
    <div data-testid="select">
      <select
        data-testid="select-input"
        value={value || ''}
        onChange={(e) => onValueChange?.(e.target.value)}
      >
        {children}
      </select>
    </div>
  ),
  SelectTrigger: ({ children }: any) => <>{children}</>,
  SelectValue: ({ placeholder }: any) => <option value="">{placeholder}</option>,
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
}));

vi.mock('@/components/ui/avatar', () => ({
  Avatar: ({ children, ...p }: any) => <div data-testid="avatar" {...p}>{children}</div>,
  AvatarImage: ({ src, ...p }: any) => <img data-testid="avatar-image" src={src} alt="" {...p} />,
  AvatarFallback: ({ children, ...p }: any) => <div data-testid="avatar-fallback" {...p}>{children}</div>,
}));

import { StudentSelector } from '@/components/parents/StudentSelector';

const makeQC = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => (
  <QueryClientProvider client={makeQC()}>
    <MemoryRouter>{ui}</MemoryRouter>
  </QueryClientProvider>
);

describe('StudentSelector', () => {
  it('renders without crashing', () => {
    render(wrap(<StudentSelector onStudentChange={vi.fn()} />));
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Select Student label', () => {
    render(wrap(<StudentSelector onStudentChange={vi.fn()} />));
    expect(screen.getByText('Select Student')).toBeTruthy();
  });

  it('renders select input', () => {
    render(wrap(<StudentSelector onStudentChange={vi.fn()} />));
    expect(screen.getByTestId('select-input')).toBeTruthy();
  });

  it('shows student options in select', () => {
    render(wrap(<StudentSelector onStudentChange={vi.fn()} />));
    const opts = Array.from(screen.getByTestId('select-input').querySelectorAll('option')).map((o: any) => o.textContent);
    expect(opts.some(t => t.includes('Alice Johnson'))).toBe(true);
    expect(opts.some(t => t.includes('Bob Smith'))).toBe(true);
  });

  it('shows admission numbers in options', () => {
    render(wrap(<StudentSelector onStudentChange={vi.fn()} />));
    const opts = Array.from(screen.getByTestId('select-input').querySelectorAll('option')).map((o: any) => o.textContent);
    expect(opts.some(t => t.includes('ADM-001'))).toBe(true);
  });

  it('does not show student card when no student selected', () => {
    render(wrap(<StudentSelector onStudentChange={vi.fn()} />));
    expect(screen.queryByTestId('avatar')).toBeNull();
  });

  it('shows selected student details when student is selected', () => {
    render(wrap(<StudentSelector onStudentChange={vi.fn()} selectedStudentId="s1" />));
    expect(screen.getByTestId('avatar')).toBeTruthy();
    expect(screen.getByText('Alice Johnson')).toBeTruthy();
  });

  it('shows admission number in student card', () => {
    render(wrap(<StudentSelector onStudentChange={vi.fn()} selectedStudentId="s1" />));
    expect(screen.getByText('ADM-001')).toBeTruthy();
  });

  it('shows class section for enrolled student', () => {
    render(wrap(<StudentSelector onStudentChange={vi.fn()} selectedStudentId="s1" />));
    expect(screen.getByText('Grade 5A')).toBeTruthy();
  });

  it('shows Not enrolled when student has no enrollments', () => {
    render(wrap(<StudentSelector onStudentChange={vi.fn()} selectedStudentId="s2" />));
    expect(screen.getByText('Not enrolled')).toBeTruthy();
  });

  it('shows avatar fallback initials', () => {
    render(wrap(<StudentSelector onStudentChange={vi.fn()} selectedStudentId="s1" />));
    expect(screen.getByTestId('avatar-fallback')).toBeTruthy();
    expect(screen.getByTestId('avatar-fallback').textContent).toBe('AJ');
  });

  it('renders choose a student placeholder', () => {
    render(wrap(<StudentSelector onStudentChange={vi.fn()} />));
    expect(screen.getByText('Choose a student')).toBeTruthy();
  });
});
