import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { ReactNode } from 'react';

const h = vi.hoisted(() => ({
  roles: ['admin'] as string[],
  uploadsInBuild: false,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ hasRole: (r: string) => h.roles.includes(r) }),
}));
vi.mock('@/lib/files/portal-upload-gate', () => ({ portalFileUploadsInBuild: () => h.uploadsInBuild }));
vi.mock('@/components/DashboardLayout', () => ({ DashboardLayout: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
vi.mock('@/components/shared/ErrorBoundary', () => ({ ErrorBoundary: ({ children }: { children: ReactNode }) => <>{children}</> }));
vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  TabsContent: ({ children, value }: { children: ReactNode; value: string }) => <section aria-label={value}>{children}</section>,
  TabsList: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  TabsTrigger: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}));
vi.mock('@/components/courses/CoursesTable', () => ({
  CoursesTable: ({ searchQuery }: { searchQuery: string }) => <div data-testid="coursestable">courses:{searchQuery}</div>,
}));
vi.mock('@/components/courses/CourseMaterialsTable', () => ({
  CourseMaterialsTable: ({ searchQuery }: { searchQuery: string }) => <div data-testid="materialstable">materials:{searchQuery}</div>,
}));
vi.mock('@/components/courses/CreateCourseDialog', () => ({
  CreateCourseDialog: ({ open }: { open: boolean }) => <div data-testid="create-dialog" data-open={String(open)} />,
}));
vi.mock('@/components/courses/UploadMaterialDialog', () => ({
  UploadMaterialDialog: ({ open }: { open: boolean }) => <div data-testid="upload-dialog" data-open={String(open)} />,
}));

import CoursesManagement from '@/pages/courses/CoursesManagement';

describe('CoursesManagement', () => {
  beforeEach(() => {
    h.roles = ['admin'];
    h.uploadsInBuild = false;
  });

  it('shows the Courses Management heading with the courses and materials tables', () => {
    render(<CoursesManagement />);
    expect(screen.getByRole('heading', { level: 1, name: 'Courses Management' })).toBeInTheDocument();
    expect(screen.getByTestId('coursestable')).toHaveTextContent('courses:');
    expect(screen.getByTestId('materialstable')).toHaveTextContent('materials:');
  });

  it('lets a course manager open the Create Course dialog', () => {
    render(<CoursesManagement />);
    expect(screen.getByTestId('create-dialog')).toHaveAttribute('data-open', 'false');
    fireEvent.click(screen.getByRole('button', { name: /Add Course/ }));
    expect(screen.getByTestId('create-dialog')).toHaveAttribute('data-open', 'true');
  });

  it('hides Add Course from a teacher, who cannot manage courses', () => {
    h.roles = ['teacher'];
    render(<CoursesManagement />);
    expect(screen.queryByRole('button', { name: /Add Course/ })).toBeNull();
  });

  it('passes the typed search to the courses table', () => {
    render(<CoursesManagement />);
    fireEvent.change(screen.getByPlaceholderText('Search courses...'), { target: { value: 'bio' } });
    expect(screen.getByTestId('coursestable')).toHaveTextContent('courses:bio');
    expect(screen.getByPlaceholderText('Search materials...')).toHaveValue('bio');
  });

  it('offers no upload control or dialog when file uploads are not in the build, even for a teacher', () => {
    h.roles = ['teacher'];
    render(<CoursesManagement />);
    expect(screen.queryByRole('button', { name: /Upload Material/ })).toBeNull();
    expect(screen.queryByTestId('upload-dialog')).toBeNull();
  });

  it('lets a teacher open the upload dialog when uploads are in the build', () => {
    h.roles = ['teacher'];
    h.uploadsInBuild = true;
    render(<CoursesManagement />);
    fireEvent.click(screen.getByRole('button', { name: /Upload Material/ }));
    expect(screen.getByTestId('upload-dialog')).toHaveAttribute('data-open', 'true');
  });
});
