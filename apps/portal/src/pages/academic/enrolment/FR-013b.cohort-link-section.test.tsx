/**
 * Feature 96 FR-013.b (B1230-AC4, AC5): the link panel of the Classes and Cohorts
 * screen. Only the transport, sign-in context and projection are stood in for.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const who = vi.hoisted(() => ({ id: 'drafter', admitted: new Set<string>() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: who.id, tenant_id: 't1' }, getCurrentOrganizationId: () => 'school-1' }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: who.admitted }),
  // The shared cohort list asks for its own capability.
  useIsOperationAdmitted: (operation: string) => who.admitted.has(operation),
}));
vi.mock('@/components/navigation/capability-projection/capabilityProjectionStore', () => ({
  isProjectionStale: () => false,
}));

import { CohortLinkSection } from './CohortLinkSection';

const PATH = '/enrolment/schools/school-1/cohort-section-links';
const DRAFT = {
  id: 'link-1',
  cohort_name: 'Grade 7',
  class_section_name: 'East',
  status: 'draft',
  drafted_by: 'drafter',
  publishable: true,
};
const page = (data: unknown[]) => ({ data: { data, meta: { limit: 50, hasMore: false, nextCursor: null } } });

function answer(path: string) {
  if (path === PATH) return Promise.resolve(page([DRAFT]));
  if (path === `${PATH}/section-options`) {
    return Promise.resolve(page([{ id: 'section-1', name: 'East', class_name: 'Grade 7' }]));
  }
  if (path === '/academic/cohorts') {
    return Promise.resolve(page([{ id: 'cohort-1', name: 'Grade 7', level_code: 'G7', version_no: 1 }]));
  }
  return Promise.reject(new Error(`unexpected read ${path}`));
}

const open = () => {
  const view = render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CohortLinkSection online />
    </QueryClientProvider>,
  );
  const toggle = screen.queryByRole('button', { name: 'Class section links' });
  if (toggle) {
    expect(api.get).not.toHaveBeenCalled();
    fireEvent.click(toggle);
  }
  return view;
};

const choose = async (label: string, option: string) => {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
};

const keyed = { headers: { 'Idempotency-Key': expect.any(String) } };

describe('B1230 cohort-to-section link panel', () => {
  beforeEach(() => {
    api.get.mockReset().mockImplementation(answer);
    api.post.mockReset().mockResolvedValue({ data: {} });
    who.id = 'drafter';
    who.admitted = new Set(['BP-ENROLMENT-CREATE-001', 'BP-ACADEMIC-COHORT-001']);
  });

  it('B1230-AC4 the drafter chooses a cohort and a section and sends their ids', async () => {
    open();
    await screen.findByText('Grade 7 to East');
    await choose('Cohort to link', 'Grade 7, level G7, version 1');
    await choose('Class section', 'Grade 7, East');
    fireEvent.click(screen.getByRole('button', { name: 'Draft link' }));
    await screen.findByText('Link drafted. A named approver publishes it.');
    expect(api.post).toHaveBeenCalledWith(
      PATH,
      { cohort_version_id: 'cohort-1', class_section_id: 'section-1', intent_id: expect.any(String) },
      keyed,
    );
    // The drafter is never offered publication of their own draft.
    expect(screen.queryByRole('button', { name: 'Publish Grade 7 to East' })).not.toBeInTheDocument();
  });

  it('B1230-AC5 a second person publishes a listed draft', async () => {
    who.id = 'approver';
    who.admitted = new Set(['BP-ACADEMIC-COHORT-001']);
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Publish Grade 7 to East' }));
    await screen.findByText('Published Grade 7 to East.');
    expect(api.post).toHaveBeenCalledWith(`${PATH}/link-1/publication`, { intent_id: expect.any(String) }, keyed);
    expect(screen.queryByRole('button', { name: 'Draft link' })).not.toBeInTheDocument();
  });

  it('B1230-AC5 a person the school has not named is told so', async () => {
    who.id = 'other';
    api.post.mockRejectedValue({
      response: { status: 403, data: { error: { code: 'ENROLMENT_SECTION_LINK_APPROVER_NOT_NAMED' } } },
    });
    open();
    fireEvent.click(await screen.findByRole('button', { name: 'Publish Grade 7 to East' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('has not named you');
  });

  it('a failed list is said so and never shown as empty; no capability reads nothing', async () => {
    api.get.mockRejectedValue(new Error('down'));
    const view = open();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryByText('No class link yet.')).not.toBeInTheDocument();
    view.unmount();
    api.get.mockClear();
    who.admitted = new Set();
    open();
    await waitFor(() => expect(api.get).not.toHaveBeenCalled());
  });
});
