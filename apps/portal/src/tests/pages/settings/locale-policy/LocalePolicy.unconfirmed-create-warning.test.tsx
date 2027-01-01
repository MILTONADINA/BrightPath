/**
 * Feature 24 FR-006, ledger BM-199: a create with no confirmed answer says so
 * whatever the list read then does. The warning stays when the new read fails,
 * and when the list comes back showing the write had committed.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const ORG = '70000000-0000-4000-8000-000000000024';
const VARIANT = '70000000-0000-4000-8000-0000000000aa';
const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (url: string, config?: unknown) => withSchoolVariants(mockGet, () => VIEW.variants)(url, config),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: () => false,
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));

import { withSchoolVariants } from '@/tests/support/school-variants-stub';
import LevelStructuresPage from '@/pages/settings/locale-policy/LevelStructuresPage';
import SubjectVersionsPage from '@/pages/settings/locale-policy/SubjectVersionsPage';

const envelope = <T,>(data: T) => ({ data: { success: true, data } });
const VIEW = {
  institution_type: 'school',
  variants: [{ id: VARIANT, name: 'School variant', version: '1', availability: 'available' }],
};

/** What the list read answers next; `null` rows mean the read fails. */
let rows: object[] | null = [];

beforeEach(() => {
  mockGet.mockReset();
  mockPost.mockReset();
  rows = [];
  mockGet.mockImplementation((url: string) => {
    if (url === '/settings/locale-policy') return Promise.resolve(envelope(VIEW));
    if (url.endsWith('/in-force'))
      return Promise.resolve(envelope({ on_date: '2027-02-01', version: null, data: [], meta: { complete: true } }));
    return rows
      ? Promise.resolve(envelope({ data: rows, meta: { nextCursor: null, complete: true } }))
      : Promise.reject({ response: { status: 503 } });
  });
});

const SCREENS = [
  {
    screen: 'Class Levels',
    Page: LevelStructuresPage,
    empty: 'No levels yet.',
    save: 'Save level structure',
    entries: [['Effective from (YYYY-MM-DD)', '2027-01-01'], ['Levels, one per line as CODE, Name', 'G1, Grade 1']],
    warning: /We could not confirm whether the level structure was saved/,
    committed: {
      id: '72000000-0000-4000-8000-000000000001',
      status: 'current',
      version_no: 1,
      effective_from: '2027-01-01',
      levels: [{ id: '73000000-0000-4000-8000-000000000001', code: 'G1', name: 'Grade 1' }],
    },
    shows: 'Version 1 — In force',
  },
  {
    screen: 'Subjects',
    Page: SubjectVersionsPage,
    empty: 'No subjects yet.',
    save: 'Create subject',
    entries: [['Subject code', 'MATH'], ['Subject name', 'Mathematics'], ['Curriculum version', '2027'], ['Effective from (YYYY-MM-DD)', '2027-01-01']],
    warning: /We could not confirm whether the subject was created/,
    committed: {
      id: '71000000-0000-4000-8000-000000000001',
      code: 'MATH',
      name: 'Mathematics',
      curriculum_version: '2027',
      status: 'active',
      version_no: 1,
      effective_from: '2027-01-01',
    },
    shows: 'Mathematics',
  },
];

describe.each(SCREENS)('INV-AUTHZ-321 BP-GLOBAL-AC-005 $screen: an unconfirmed create', (s) => {
  it.each([
    ['a lost response', new Error('Network Error')],
    ['a 503', { response: { status: 503 } }],
  ])('keeps its warning after %s, a failed read and the reload', async (_name, failure) => {
    const user = userEvent.setup();
    mockPost.mockImplementation(() => {
      rows = null;
      return Promise.reject(failure);
    });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <s.Page />
      </QueryClientProvider>,
    );
    expect(await screen.findByText(s.empty)).toBeInTheDocument();
    for (const [label, value] of s.entries) fireEvent.change(screen.getByLabelText(label), { target: { value } });
    await user.click(screen.getByLabelText('Adopted variant'));
    await user.click(await screen.findByRole('option', { name: 'School variant (version 1)' }));
    await user.click(screen.getByRole('button', { name: s.save }));
    const reload = await screen.findByRole('button', { name: 'Reload the list' });
    expect(screen.getByText(s.warning)).toBeInTheDocument();
    rows = [s.committed];
    await user.click(reload);
    expect(await screen.findByText(s.shows)).toBeInTheDocument();
    expect(screen.getByText(s.warning)).toBeInTheDocument();
    expect(mockPost).toHaveBeenCalledTimes(1);
  });
});
