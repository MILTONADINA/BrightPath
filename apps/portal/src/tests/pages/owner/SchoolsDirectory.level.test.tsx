/**
 * BP-INSTITUTION-MODEL-SEMANTICS-001: the owner "Add School" dialog sends the
 * chosen institution level to POST /organization/schools
 * (institution_level), so the new leaf's schools.level is not null.
 * Real page + real hook + real API mapping; only the HTTP client is mocked.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockPost } = vi.hoisted(() => ({ mockPost: vi.fn() }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useSearchParams: () => [new URLSearchParams('action=add'), vi.fn()],
  };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: (...args: unknown[]) => mockPost(...args) } }));
vi.mock('@/lib/api/owner', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/owner')>();
  return {
    ...actual,
    fetchOwnerContext: vi.fn().mockResolvedValue({ organization_id: 'org-1' }),
    fetchSchoolsDirectoryList: vi.fn().mockResolvedValue([]),
  };
});

import SchoolsDirectory from '@/pages/owner/SchoolsDirectory';
import { fetchSchoolsDirectoryList } from '@/lib/api/owner';

const wrap = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter><SchoolsDirectory /></MemoryRouter></QueryClientProvider>,
  );
};

describe('SchoolsDirectory add school', () => {
  beforeEach(() => {
    mockPost.mockReset();
    mockPost.mockResolvedValue({ data: { school_id: 'school-9' } });
  });

  it('BP-INSTITUTION-MODEL-SEMANTICS-001 the create request body carries the selected level', async () => {
    wrap();
    // Wait for the directory list (it renders only after the owner context).
    await waitFor(() => expect(fetchSchoolsDirectoryList).toHaveBeenCalled());
    await screen.findByText('No schools in your network yet');
    const name = await screen.findByLabelText(/School Name/);
    fireEvent.change(name, { target: { value: 'Green Valley' } });

    const create = screen.getByRole('button', { name: 'Create School' });
    expect(create).toBeDisabled();

    fireEvent.mouseDown(screen.getByLabelText(/Institution level/));
    fireEvent.click(await screen.findByRole('option', { name: 'TVET / Vocational College' }));
    expect(create).not.toBeDisabled();
    fireEvent.click(create);

    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [path, body, options] = mockPost.mock.calls[0];
    expect(path).toBe('/organization/schools');
    expect(body).toMatchObject({
      group_root_id: 'org-1', display_name: 'Green Valley', school_type: 'secondary',
      institution_level: 'tvet', intent_id: expect.any(String),
    });
    expect(options.headers['Idempotency-Key']).toBe(body.intent_id);
  });
});
