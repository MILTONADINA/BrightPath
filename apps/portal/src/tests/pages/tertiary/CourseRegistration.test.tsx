import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test Student' }, roles: [{ role: 'student' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

// Note: CourseRegistration.tsx uses `coursesLoading` which is not destructured from useCourseOfferings.
// This is a bug in the source. We mock the module so the hook returns what the component needs,
// but since `coursesLoading` is referenced as a free variable in scope, we cannot fix it via mock alone.
// We keep the mock minimal and rely on the fact that registrationsLoading=false prevents the crash.
vi.mock('@/hooks/queries/useTertiaryTVET', () => ({
  useCourseOfferings: () => ({ data: [], isLoading: false, error: null })
}));

const courseState = vi.hoisted(() => ({ registrations: [] as any[] }));

vi.mock('@/hooks/useCourseCredits', () => ({
  useStudentEnrollments: () => ({ data: courseState.registrations, isLoading: false, error: null }),
  useEnrollInCourse: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/hooks/useTeacher', () => ({
  useCurrentTerm: () => ({ data: null, isLoading: false })
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() }
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: any) => <div data-testid="pageheader"><h1>{title}</h1><p>{description}</p></div>
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message }: any) => <div data-testid="errorstate"><p>{title}</p><p>{message}</p></div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <table data-testid="table" {...props}>{children}</table>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableCell: ({ children, ...props }: any) => <td {...props}>{children}</td>,
  TableHead: ({ children, ...props }: any) => <th {...props}>{children}</th>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialogcontent">{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>
}));

import CourseRegistration from '@/pages/tertiary/CourseRegistration';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CourseRegistration', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<CourseRegistration />);
    expect(container).toBeTruthy();
  });

  it('renders Course Registration heading', () => {
    const { getByText } = wrap(<CourseRegistration />);
    expect(getByText('Course Registration')).toBeTruthy();
  });

  it('renders Registered Courses summary card', () => {
    const { getByText } = wrap(<CourseRegistration />);
    expect(getByText('Registered Courses')).toBeTruthy();
  });

  it('renders Total Credits summary card', () => {
    const { getByText } = wrap(<CourseRegistration />);
    expect(getByText('Total Credits')).toBeTruthy();
  });

  it('renders Completed summary card', () => {
    const { getByText } = wrap(<CourseRegistration />);
    expect(getByText('Completed')).toBeTruthy();
  });

  it('renders My Registered Courses table card', () => {
    const { getByText } = wrap(<CourseRegistration />);
    expect(getByText('My Registered Courses')).toBeTruthy();
  });

  it('shows empty state when no registrations', () => {
    const { getByText } = wrap(<CourseRegistration />);
    expect(getByText('No courses registered yet')).toBeTruthy();
  });

  it('renders Register Course button', () => {
    const { getByText } = wrap(<CourseRegistration />);
    expect(getByText('Register Course')).toBeTruthy();
  });

  it('renders search input', () => {
    const { getByPlaceholderText } = wrap(<CourseRegistration />);
    expect(getByPlaceholderText('Search courses...')).toBeTruthy();
  });

  // #35 (second site): `searchQuery` occurred exactly twice in this file — the
  // useState and the Input's value — so the "Search courses..." box was operable
  // and filtered nothing.
  it('filters the registered-courses table by the typed query', () => {
    courseState.registrations = [
      { id: 'r1', course_code: 'CSC101', course_name: 'Intro to Computing', credit_hours: 3, status: 'registered' },
      { id: 'r2', course_code: 'MTH204', course_name: 'Linear Algebra', credit_hours: 4, status: 'registered' },
    ];
    const { getByPlaceholderText, getByText, queryByText } = wrap(<CourseRegistration />);
    expect(getByText('Intro to Computing')).toBeTruthy();
    expect(getByText('Linear Algebra')).toBeTruthy();

    fireEvent.change(getByPlaceholderText('Search courses...'), { target: { value: 'mth' } });

    expect(queryByText('Intro to Computing')).toBeNull();
    expect(getByText('Linear Algebra')).toBeTruthy();
    courseState.registrations = [];
  });

  it('distinguishes a search miss from having no registrations at all', () => {
    courseState.registrations = [
      { id: 'r1', course_code: 'CSC101', course_name: 'Intro to Computing', credit_hours: 3, status: 'registered' },
    ];
    const { getByPlaceholderText, getByText, queryByText } = wrap(<CourseRegistration />);
    fireEvent.change(getByPlaceholderText('Search courses...'), { target: { value: 'zzz' } });

    expect(getByText('No registered course matches "zzz"')).toBeTruthy();
    expect(queryByText('No courses registered yet')).toBeNull();
    // The "Register for courses" CTA belongs to a genuinely empty roster, not to
    // a filtered miss.
    expect(queryByText('Register for courses')).toBeNull();
    courseState.registrations = [];
  });

  it('keeps the summary totals on the full list while the table is filtered', () => {
    courseState.registrations = [
      { id: 'r1', course_code: 'CSC101', course_name: 'Intro to Computing', credit_hours: 3, status: 'registered' },
      { id: 'r2', course_code: 'MTH204', course_name: 'Linear Algebra', credit_hours: 4, status: 'registered' },
    ];
    const { getByPlaceholderText, getAllByTestId } = wrap(<CourseRegistration />);
    fireEvent.change(getByPlaceholderText('Search courses...'), { target: { value: 'mth' } });
    const cards = getAllByTestId('card');
    const credits = cards.find((c) => c.textContent?.startsWith('Total Credits'));
    // 3 + 4 = 7 for the semester; filtering the table must not restate the total.
    expect(credits?.textContent).toBe('Total Credits7');
    courseState.registrations = [];
  });
});
