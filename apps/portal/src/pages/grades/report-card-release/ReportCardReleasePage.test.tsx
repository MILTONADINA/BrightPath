import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import ReportCardReleasePage from './ReportCardReleasePage';

// Feature 31 US-31.8: choose a run, see recipients, draft, release, outcomes.
// G5.2 / INV-VERIFY-191: no answer, 408 and 5xx stay unconfirmed and retry the
// same intent; a coded 4xx refusal is shown.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

const run = {
  organization_id: 'o', term_id: 't', class_section_id: 'c',
  term_name: 'Term 1', class_section_name: '4A',
};

function serve(draft: unknown) {
  get.mockImplementation((url: string) => {
    if (url.endsWith('/runs')) return Promise.resolve({ data: { data: [run], next_cursor: null } });
    if (url.endsWith('/outcomes'))
      return Promise.resolve({
        data: { data: [{ student_id: 's', name: 'Amina', outcome: 'NOT_SENT', reason: 'no_consent', guardian_count: 0 }], next_cursor: null },
      });
    return Promise.resolve({
      data: {
        version: 'v', learner_count: 1, next_cursor: null, draft,
        data: [{ student_id: 's', name: 'Amina', reason: null, guardians: [{ guardian_id: 'g', name: 'Grace', receives: true, reason: null }] }],
      },
    });
  });
}

async function choose() {
  render(<ReportCardReleasePage />);
  fireEvent.click(await screen.findByText('4A, Term 1'));
  await screen.findByText('Grace: receives it');
}

describe('US-31.8 ReportCardReleasePage', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it.each([
    ['no answer', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['a 408', { response: { status: 408 } }],
    ['a 503', { response: { status: 503 } }],
  ])('drafts with the version read and keeps the intent after %s', async (_case, failure) => {
    serve(null);
    post.mockRejectedValueOnce(failure).mockResolvedValueOnce({ data: {} });
    await choose();
    fireEvent.click(screen.getByRole('button', { name: 'Draft release' }));
    await screen.findByText(/No answer from the server/);
    fireEvent.click(screen.getByRole('button', { name: 'Draft release' }));
    await screen.findByText(/Draft saved/);
    const [first, second] = post.mock.calls.map((call) => call[1]);
    expect(first).toMatchObject({ term_id: 't', class_section_id: 'c', version: 'v' });
    expect(second.intent_id).toBe(first.intent_id);
  });

  it('offers no release to the author', async () => {
    serve({ id: 'd', state: 'DRAFT', version: 'v', drafted_by_you: true });
    await choose();
    expect(screen.queryByRole('button', { name: 'Release' })).toBeNull();
    expect(screen.getByText(/waits for another person/)).toBeInTheDocument();
  });

  it('releases the draft another person made and shows a coded refusal', async () => {
    serve({ id: 'd', state: 'DRAFT', version: 'v', drafted_by_you: false });
    post.mockRejectedValueOnce({
      response: { status: 409, data: { error: { code: 'REPORT_CARD_RELEASE_STALE_OR_REUSED' } } },
    });
    await choose();
    fireEvent.click(screen.getByRole('button', { name: 'Release' }));
    expect(await screen.findByText(/changed. Read it again/)).toBeInTheDocument();
  });

  it('reads the outcome per learner of a released run', async () => {
    serve({ id: 'd', state: 'RELEASED', version: 'v', drafted_by_you: false });
    await choose();
    expect(await screen.findByText('Not sent: No consent recorded')).toBeInTheDocument();
  });

  it('never shows the list of another school after the run is changed', async () => {
    const other = { ...run, organization_id: 'o2', class_section_name: '5B' };
    let late: (value: unknown) => void = () => undefined;
    const list = (name: string) => ({
      data: {
        version: name, learner_count: 1, next_cursor: null, draft: null,
        data: [{ student_id: name, name, reason: null, guardians: [] }],
      },
    });
    get.mockImplementation((url: string, config?: { params?: { class_section_id?: string } }) => {
      if (url.endsWith('/runs'))
        return Promise.resolve({ data: { data: [run, { ...other, class_section_id: 'd' }], next_cursor: null } });
      if (config?.params?.class_section_id === 'c') return new Promise((resolve) => (late = resolve));
      return Promise.resolve(list('Second school learner'));
    });
    render(<ReportCardReleasePage />);
    fireEvent.click(await screen.findByText('4A, Term 1'));
    fireEvent.click(screen.getByText('5B, Term 1'));
    await screen.findByText('Second school learner');
    await act(async () => late(list('First school learner')));
    expect(screen.queryByText('First school learner')).toBeNull();
    expect(screen.getByText('Second school learner')).toBeInTheDocument();
  });
});
