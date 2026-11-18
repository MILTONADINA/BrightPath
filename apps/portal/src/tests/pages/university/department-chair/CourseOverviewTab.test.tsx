import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() }
}));

vi.mock('@/hooks/useUniversity', () => ({}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => 'org-1', hasRole: () => true }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: (props: any) => <div data-testid="progress" {...props} />
}));

import { CourseOverviewTab } from '@/pages/university/department-chair/CourseOverviewTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CourseOverviewTab', () => {
  it('renders without crashing with no courses', () => {
    const { container } = wrap(
      <CourseOverviewTab
        courses={[]}
        coursesLoading={false}
        onCreateSection={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
  });

  it('shows empty state when no courses', () => {
    const { getByText } = wrap(
      <CourseOverviewTab
        courses={[]}
        coursesLoading={false}
        onCreateSection={vi.fn()}
      />
    );
    expect(getByText('No courses in department')).toBeTruthy();
  });

  it('shows loading state when coursesLoading is true', () => {
    const { getByText } = wrap(
      <CourseOverviewTab
        courses={undefined}
        coursesLoading={true}
        onCreateSection={vi.fn()}
      />
    );
    expect(getByText('Loading courses...')).toBeTruthy();
  });

  it('renders course when courses provided', () => {
    const courses = [{
      id: 'c1',
      name: 'Data Structures',
      code: 'CS-201',
      credits: 3,
      is_active: true,
      course_sections: [],
    }];
    const { getByText } = wrap(
      <CourseOverviewTab
        courses={courses as any}
        coursesLoading={false}
        onCreateSection={vi.fn()}
      />
    );
    expect(getByText('Data Structures')).toBeTruthy();
  });

  it('renders Create Section button for course with no sections', () => {
    const courses = [{
      id: 'c1',
      name: 'Algorithms',
      code: 'CS-301',
      credits: 3,
      is_active: true,
      course_sections: [],
    }];
    const { getByText } = wrap(
      <CourseOverviewTab
        courses={courses as any}
        coursesLoading={false}
        onCreateSection={vi.fn()}
      />
    );
    expect(getByText('Create Section')).toBeTruthy();
  });
});
