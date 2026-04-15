import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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

vi.mock('@/components/ui/form', () => ({
  FormField: ({ render: renderFn, control, name }: any) =>
    renderFn({ field: { value: '', onChange: vi.fn(), onBlur: vi.fn(), ref: vi.fn(), name } }),
  FormItem: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormControl: ({ children }: any) => <div>{children}</div>,
  FormMessage: () => null,
  FormDescription: ({ children }: any) => <p>{children}</p>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h3>{children}</h3>,
}));

import { AssignmentBasicInfo } from '@/components/teacher/assignments/AssignmentBasicInfo';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

function makeForm(watchValue = ''): any {
  return {
    control: {},
    watch: vi.fn().mockReturnValue(watchValue),
    setValue: vi.fn(),
  };
}

const courses = [
  { course_id: 'c1', course_name: 'Mathematics', classes: [{ id: 'cl1', name: 'Form 1A' }] },
];

const terms = [
  { id: 't1', name: 'Term 1', is_current: true },
];

describe('AssignmentBasicInfo', () => {
  it('renders without crashing', () => {
    wrap(<AssignmentBasicInfo form={makeForm()} courses={courses} terms={terms} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Assignment Details title', () => {
    wrap(<AssignmentBasicInfo form={makeForm()} courses={courses} terms={terms} />);
    expect(screen.getByText('Assignment Details')).toBeTruthy();
  });

  it('shows Title label', () => {
    wrap(<AssignmentBasicInfo form={makeForm()} courses={courses} terms={terms} />);
    expect(screen.getByText('Title *')).toBeTruthy();
  });

  it('shows Description label', () => {
    wrap(<AssignmentBasicInfo form={makeForm()} courses={courses} terms={terms} />);
    expect(screen.getByText('Description')).toBeTruthy();
  });

  it('shows Type label', () => {
    wrap(<AssignmentBasicInfo form={makeForm()} courses={courses} terms={terms} />);
    expect(screen.getByText('Type')).toBeTruthy();
  });

  it('shows Term label', () => {
    wrap(<AssignmentBasicInfo form={makeForm()} courses={courses} terms={terms} />);
    expect(screen.getByText('Term *')).toBeTruthy();
  });

  it('renders with undefined courses and terms', () => {
    wrap(<AssignmentBasicInfo form={makeForm()} courses={undefined} terms={undefined} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Course/Subject label', () => {
    wrap(<AssignmentBasicInfo form={makeForm()} courses={courses} terms={terms} />);
    expect(screen.getByText('Course/Subject *')).toBeTruthy();
  });

  it('shows Class label', () => {
    wrap(<AssignmentBasicInfo form={makeForm()} courses={courses} terms={terms} />);
    expect(screen.getByText('Class *')).toBeTruthy();
  });
});
