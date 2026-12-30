import { beforeEach, describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const h = vi.hoisted(() => ({
  params: {} as { assignmentId?: string },
  navigate: vi.fn(),
  online: true,
  hookArgs: [] as string[],
  data: {
    assignmentId: '',
    assignment: undefined as { title: string; course?: { name: string }; class?: { name: string } } | undefined,
    isLoading: false,
    error: null as Error | null,
    refetch: vi.fn(),
    downloadAllSubmissions: vi.fn(),
    isDownloading: false,
  },
}));

vi.mock('react-router-dom', () => ({
  useParams: () => h.params,
  useNavigate: () => h.navigate,
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => h.online }));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' } }) }));
vi.mock('@/hooks/useAssignmentSubmissions', () => ({
  useAssignmentSubmissionsData: (assignmentId: string) => {
    h.hookArgs.push(assignmentId);
    return h.data;
  },
}));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: { title: string; description?: string }) => (
    <header>
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </header>
  ),
}));
vi.mock('@/components/teacher/JourneyGraderWorkspace', () => ({
  JourneyGraderWorkspace: ({ assignmentId, timeZone }: { assignmentId: string; timeZone: string }) => (
    <div data-testid="grader">{`${assignmentId}|${timeZone}`}</div>
  ),
}));

import AssignmentSubmissions from '@/pages/teacher/AssignmentSubmissions';

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e';

describe('AssignmentSubmissions', () => {
  beforeEach(() => {
    h.params = {};
    h.online = true;
    h.hookArgs.length = 0;
    h.navigate.mockClear();
    h.data = {
      assignmentId: '',
      assignment: undefined,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
      downloadAllSubmissions: vi.fn(),
      isDownloading: false,
    };
  });

  it('shows "Assignment not found" without a grader when the route has no valid assignment id', () => {
    render(<AssignmentSubmissions />);
    expect(h.hookArgs[0]).toBe('');
    expect(screen.getByText('Assignment not found')).toBeInTheDocument();
    expect(screen.getByText('Open submissions from your assignments list.')).toBeInTheDocument();
    expect(screen.queryByTestId('grader')).toBeNull();
  });

  it('loads the route assignment and shows its title, course/class and grader in the tenant time zone', () => {
    h.params = { assignmentId: ID };
    h.data = { ...h.data, assignmentId: ID, assignment: { title: 'Essay 1', course: { name: 'English' }, class: { name: 'Form 3' } } };
    render(<AssignmentSubmissions />);

    expect(h.hookArgs[0]).toBe(ID);
    expect(screen.getByRole('heading', { name: 'Essay 1' })).toBeInTheDocument();
    expect(screen.getByText('English • Form 3')).toBeInTheDocument();
    expect(screen.getByTestId('grader')).toHaveTextContent(`${ID}|Africa/Nairobi`);

    fireEvent.click(screen.getByRole('button', { name: 'Download All' }));
    expect(h.data.downloadAllSubmissions).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Back to Assignments' }));
    expect(h.navigate).toHaveBeenCalledWith('/teacher/assignments');
  });

  it('shows the loading skeleton while the assignment loads', () => {
    h.data = { ...h.data, assignmentId: ID, isLoading: true };
    render(<AssignmentSubmissions />);
    expect(screen.getByRole('status', { name: 'Loading assignment' })).toBeInTheDocument();
    expect(screen.queryByTestId('grader')).toBeNull();
  });

  it('shows a retryable error alert instead of the grader when loading fails', () => {
    h.data = { ...h.data, assignmentId: ID, error: new Error('boom') };
    render(<AssignmentSubmissions />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(h.data.refetch).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('grader')).toBeNull();
  });

  it('shows only the offline notice when the device is offline', () => {
    h.online = false;
    h.data = { ...h.data, assignmentId: ID, assignment: { title: 'Essay 1' } };
    render(<AssignmentSubmissions />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Essay 1' })).toBeNull();
  });
});
