// BP-ACADEMIC-CALENDAR-001 portal screen (FR-003, FR-004): a calendar is drafted,
// its errors are shown, publication is a deliberate action on one valid draft, and
// a retry of the same draft reuses its intent id.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { post, get } = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post, get } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', organization_id: 'org-1' } }),
}));
vi.mock('@/hooks/useAcademicData', () => ({
  useAcademicYears: () => ({ data: [{ id: 'year-1', name: '2027' }] }),
}));

import CalendarVersionsPage from '@/pages/academic/versions/CalendarVersionsPage';
import { calendarTermsProblem } from '@/pages/academic/versions/calendar-terms';

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <CalendarVersionsPage />
    </QueryClientProvider>
  );
}

async function chooseYear() {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Academic year' }));
  fireEvent.click(await screen.findByRole('option', { name: '2027' }));
}

function fillTerm(index: number, label: string, starts: string, ends: string) {
  const row = screen.getAllByRole('textbox', { name: `Term ${index + 1} label` })[0];
  fireEvent.change(row, { target: { value: label } });
  const starts_on = screen.getAllByLabelText('Starts on')[index];
  const ends_on = screen.getAllByLabelText('Ends on')[index];
  fireEvent.change(starts_on, { target: { value: starts } });
  fireEvent.change(ends_on, { target: { value: ends } });
}

describe('BP-ACADEMIC-CALENDAR-001 calendar versions screen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    get.mockResolvedValue({ data: { items: [], total: 0, page: 1, limit: 100 } });
  });

  it('keeps Save draft disabled until a year and valid terms are chosen', async () => {
    renderPage();
    const save = screen.getByRole('button', { name: 'Save draft' });
    expect(save).toBeDisabled();
    await chooseYear();
    expect(save).toBeDisabled();
    fillTerm(0, 'Term 1', '2027-01-11', '2027-04-02');
    await waitFor(() => expect(save).toBeEnabled());
  });

  it('shows a plain overlap problem and does not save an overlapping draft', async () => {
    renderPage();
    await chooseYear();
    fillTerm(0, 'Term 1', '2027-01-11', '2027-04-02');
    fireEvent.click(screen.getByRole('button', { name: 'Add term' }));
    fillTerm(1, 'Term 2', '2027-04-01', '2027-07-01');
    expect(await screen.findByRole('alert')).toHaveTextContent('Term 1 and term 2 overlap.');
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });

  it('saves a draft with server term numbers, then reuses the intent id when a lost response is retried', async () => {
    post
      .mockRejectedValueOnce({ response: { data: { message: 'academic.calendar_no_terms' } } })
      .mockResolvedValueOnce({
        data: { id: 'cal-1', version_no: 1, status: 'draft', terms: [], published_at: null },
      });
    renderPage();
    await chooseYear();
    fillTerm(0, '  Term 1 ', '2027-01-11', '2027-04-02');
    const save = screen.getByRole('button', { name: 'Save draft' });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    expect(await screen.findByRole('status')).toHaveTextContent('academic.calendar_no_terms');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    const [path, first] = post.mock.calls[0];
    const [, second] = post.mock.calls[1];
    expect(path).toBe('/academic-versions/calendars');
    expect(first).toEqual({
      intent_id: expect.any(String),
      organization_id: 'org-1',
      academic_year_id: 'year-1',
      terms: [{ term_no: 1, label: 'Term 1', starts_on: '2027-01-11', ends_on: '2027-04-02' }],
    });
    expect(second.intent_id).toBe(first.intent_id);
    expect(await screen.findByRole('status')).toHaveTextContent('Draft version 1 saved');
  });

  it('publishes one draft by id, scoped to the school, and lists its status', async () => {
    get.mockResolvedValue({
      data: {
        items: [
          {
            id: 'cal-1',
            organization_id: 'org-1',
            academic_year_id: 'year-1',
            version_no: 1,
            status: 'draft',
            published_at: null,
            terms: [{ term_no: 1, label: 'T1', starts_on: '2027-01-11', ends_on: '2027-04-02' }],
          },
        ],
        total: 1,
        page: 1,
        limit: 100,
      },
    });
    post.mockResolvedValueOnce({
      data: {
        id: 'cal-1',
        version_no: 1,
        status: 'published',
        published_at: '2027-01-01T00:00:00.000Z',
        terms: [],
      },
    });
    renderPage();
    await chooseYear();
    const table = await screen.findByRole('table', { name: 'Calendar versions' });
    expect(within(table).getByText('draft')).toBeInTheDocument();
    fireEvent.click(within(table).getByRole('button', { name: 'Publish version 1' }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith('/academic-versions/calendars/cal-1/publish', {
        intent_id: expect.any(String),
        organization_id: 'org-1',
      })
    );
  });

  it('disables publish for a draft with no terms', async () => {
    get.mockResolvedValue({
      data: {
        items: [
          {
            id: 'cal-2',
            organization_id: 'org-1',
            academic_year_id: 'year-1',
            version_no: 2,
            status: 'draft',
            published_at: null,
            terms: [],
          },
        ],
        total: 1,
        page: 1,
        limit: 100,
      },
    });
    renderPage();
    await chooseYear();
    const table = await screen.findByRole('table', { name: 'Calendar versions' });
    expect(within(table).getByRole('button', { name: 'Publish version 2' })).toBeDisabled();
  });

  it('validates terms in plain words without the server', () => {
    expect(calendarTermsProblem([])).toBe('Add at least one term.');
    expect(
      calendarTermsProblem([{ label: '', starts_on: '2027-01-01', ends_on: '2027-02-01' }])
    ).toBe('Term 1 needs a label.');
    expect(
      calendarTermsProblem([{ label: 'A', starts_on: '2027-03-01', ends_on: '2027-02-01' }])
    ).toBe('Term 1 ends before it starts.');
    expect(
      calendarTermsProblem([
        { label: 'A', starts_on: '2027-01-01', ends_on: '2027-03-31' },
        { label: 'B', starts_on: '2027-04-01', ends_on: '2027-06-30' },
      ])
    ).toBeNull();
  });
});
