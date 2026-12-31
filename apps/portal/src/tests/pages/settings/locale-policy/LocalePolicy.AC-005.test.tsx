/**
 * BP-GLOBAL-AC-005 rows 16 and 17 (FR-006, FR-003): on the level-structure and
 * subject screens, a saved message appears only after the server's answer, and
 * a lost response (no HTTP response) shows an indeterminate state, not a
 * failure. Retrying the same action reuses the same Idempotency-Key, so the
 * server replays the first outcome.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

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
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));

import { withSchoolVariants } from '@/tests/support/school-variants-stub';
import LevelStructuresPage from '@/pages/settings/locale-policy/LevelStructuresPage';
import SubjectVersionsPage from '@/pages/settings/locale-policy/SubjectVersionsPage';

const envelope = <T,>(data: T) => ({ data: { success: true, data } });
const VIEW = {
  organization_id: ORG,
  institution_type: 'secondary',
  jurisdiction: { status: 'not_configured', country_code: null, matrix_version: null, rights_deadline_policy_ref: null, retention_policy_ref: null },
  variants: [{ id: VARIANT, kind: 'curriculum', code: 'SCH', name: 'School variant', version: '1', availability: 'available' }],
  variants_truncated: false,
};
const PAGE_META = { nextCursor: null, complete: true };
const SUBJECT_ID = '73000000-0000-4000-8000-0000000000bb';
const ACTIVE_SUBJECT = {
  id: SUBJECT_ID,
  subject_key: '73000000-0000-4000-8000-0000000000aa',
  organization_id: ORG,
  code: 'MATH',
  name: 'Mathematics',
  curriculum_version: '2026',
  schema_variant_id: VARIANT,
  status: 'active',
  version_no: 1,
  prior_version_id: null,
};
/** No HTTP response arrived: a dropped connection, the server may have applied the write. */
const lostResponse = Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });

function renderScreen(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

async function fillLevelForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByLabelText('Adopted variant'));
  await user.click(await screen.findByRole('option', { name: 'School variant (version 1)' }));
  await user.type(screen.getByLabelText('Effective from (YYYY-MM-DD)'), '2027-01-01');
  await user.type(screen.getByLabelText('Levels, one per line as CODE, Name'), 'G7, Grade 7');
}

describe('BP-GLOBAL-AC-005 rows 16 and 17: lost-response states on the level and subject screens', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('[BP-GLOBAL-AC-005 BP-ACADEMIC-LEVEL-001 FR-006] a lost level-structure save shows an indeterminate state, and retrying reuses the same intent', async () => {
    const user = userEvent.setup();
    mockGet.mockImplementation((url: string) =>
      Promise.resolve(url === '/settings/locale-policy' ? envelope(VIEW) : envelope({ data: [], meta: PAGE_META })),
    );
    mockPost.mockRejectedValueOnce(lostResponse).mockResolvedValueOnce(
      envelope({
        id: '71000000-0000-4000-8000-000000000001',
        organization_id: ORG,
        institution_type: 'secondary',
        schema_variant_id: VARIANT,
        version_no: 1,
        status: 'current',
        effective_from: '2027-01-01',
        effective_to: null,
        prior_version_id: null,
        levels: [{ id: '72000000-0000-4000-8000-000000000001', code: 'G7', name: 'Grade 7', ordinal: 1 }],
      }),
    );
    renderScreen(<LevelStructuresPage />);
    expect(await screen.findByRole('button', { name: 'Save level structure' })).toBeInTheDocument();
    await fillLevelForm(user);
    await user.click(screen.getByRole('button', { name: 'Save level structure' }));

    expect(await screen.findByText(/could not confirm whether the level structure was saved/)).toBeInTheDocument();
    expect(screen.queryByText(/was not saved/)).not.toBeInTheDocument();
    expect(screen.queryByText(/saved as version/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save level structure' }));
    expect(await screen.findByText('Level structure saved as version 1.')).toBeInTheDocument();
    expect(screen.queryByText(/could not confirm whether the level structure was saved/)).not.toBeInTheDocument();

    const first = mockPost.mock.calls[0][2] as { headers: Record<string, string> };
    const retry = mockPost.mock.calls[1][2] as { headers: Record<string, string> };
    expect(retry.headers['Idempotency-Key']).toBe(first.headers['Idempotency-Key']);
    expect(mockPost.mock.calls[1][1]).toEqual(mockPost.mock.calls[0][1]);
  });

  it('[BP-GLOBAL-AC-005 BP-ACADEMIC-LEVEL-001 FR-006] a level-structure save the server refuses is a failure, not an indeterminate state', async () => {
    const user = userEvent.setup();
    mockGet.mockImplementation((url: string) =>
      Promise.resolve(url === '/settings/locale-policy' ? envelope(VIEW) : envelope({ data: [], meta: PAGE_META })),
    );
    mockPost.mockRejectedValueOnce({ response: { status: 400, data: {}, headers: {} } });
    renderScreen(<LevelStructuresPage />);
    expect(await screen.findByRole('button', { name: 'Save level structure' })).toBeInTheDocument();
    await fillLevelForm(user);
    await user.click(screen.getByRole('button', { name: 'Save level structure' }));

    expect(await screen.findByText('The level structure was not saved. Check the values and try again.')).toBeInTheDocument();
    expect(screen.queryByText(/could not confirm/)).not.toBeInTheDocument();
  });

  it('[BP-GLOBAL-AC-005 BP-ACADEMIC-LEVEL-001 FR-006] a level-structure save answered by a server error is indeterminate and read again', async () => {
    const user = userEvent.setup();
    mockGet.mockImplementation((url: string) =>
      Promise.resolve(url === '/settings/locale-policy' ? envelope(VIEW) : envelope({ data: [], meta: PAGE_META })),
    );
    mockPost.mockRejectedValueOnce({ response: { status: 500, data: {}, headers: {} } });
    renderScreen(<LevelStructuresPage />);
    expect(await screen.findByRole('button', { name: 'Save level structure' })).toBeInTheDocument();
    await fillLevelForm(user);
    const listReads = () => mockGet.mock.calls.filter(([url]) => url === '/academic/level-structures').length;
    const before = listReads();
    await user.click(screen.getByRole('button', { name: 'Save level structure' }));

    expect(await screen.findByText(/could not confirm/)).toBeInTheDocument();
    expect(screen.queryByText(/was not saved/)).not.toBeInTheDocument();
    await waitFor(() => expect(listReads()).toBeGreaterThan(before));
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('[BP-GLOBAL-AC-005 BP-ACADEMIC-LEVEL-001 FR-006] the level-structure saved message waits for the server answer', async () => {
    const user = userEvent.setup();
    mockGet.mockImplementation((url: string) =>
      Promise.resolve(url === '/settings/locale-policy' ? envelope(VIEW) : envelope({ data: [], meta: PAGE_META })),
    );
    let answer: (value: unknown) => void = () => undefined;
    mockPost.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    renderScreen(<LevelStructuresPage />);
    expect(await screen.findByRole('button', { name: 'Save level structure' })).toBeInTheDocument();
    await fillLevelForm(user);
    await user.click(screen.getByRole('button', { name: 'Save level structure' }));
    expect(screen.queryByText(/saved as version/)).not.toBeInTheDocument();
    expect(screen.queryByText(/could not confirm/)).not.toBeInTheDocument();

    answer(
      envelope({
        id: '71000000-0000-4000-8000-000000000001',
        organization_id: ORG,
        institution_type: 'secondary',
        schema_variant_id: VARIANT,
        version_no: 1,
        status: 'current',
        effective_from: '2027-01-01',
        effective_to: null,
        prior_version_id: null,
        levels: [],
      }),
    );
    expect(await screen.findByText('Level structure saved as version 1.')).toBeInTheDocument();
  });

  it('[BP-GLOBAL-AC-005 BP-ACADEMIC-SUBJECT-001 FR-006] a lost subject create shows an indeterminate state, and retrying replays the same intent', async () => {
    const user = userEvent.setup();
    mockGet.mockImplementation((url: string) =>
      Promise.resolve(url === '/settings/locale-policy' ? envelope(VIEW) : envelope({ data: [], meta: PAGE_META })),
    );
    mockPost.mockRejectedValueOnce(lostResponse).mockResolvedValueOnce(envelope({ ...ACTIVE_SUBJECT, version_no: 1 }));
    renderScreen(<SubjectVersionsPage />);
    expect(await screen.findByText('No subjects yet.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Subject code'), 'MATH');
    await user.type(screen.getByLabelText('Subject name'), 'Mathematics');
    await user.type(screen.getByLabelText('Curriculum version'), '2026');
    await user.type(screen.getByLabelText('Effective from (YYYY-MM-DD)'), '2027-01-01');
    await user.click(screen.getByLabelText('Adopted variant'));
    await user.click(await screen.findByRole('option', { name: 'School variant (version 1)' }));
    await user.click(screen.getByRole('button', { name: 'Create subject' }));

    expect(await screen.findByText(/could not confirm whether the subject was created/)).toBeInTheDocument();
    expect(screen.queryByText(/was not created/)).not.toBeInTheDocument();
    expect(screen.queryByText(/created as version/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Create subject' }));
    expect(await screen.findByText('Subject MATH created as version 1.')).toBeInTheDocument();

    const first = mockPost.mock.calls[0][2] as { headers: Record<string, string> };
    const retry = mockPost.mock.calls[1][2] as { headers: Record<string, string> };
    expect(retry.headers['Idempotency-Key']).toBe(first.headers['Idempotency-Key']);
  });

  it('[BP-GLOBAL-AC-005 BP-ACADEMIC-SUBJECT-001 FR-006] a lost subject archive shows an indeterminate state, and retrying replays the same intent', async () => {
    const user = userEvent.setup();
    mockGet.mockImplementation((url: string) =>
      Promise.resolve(url === '/settings/locale-policy' ? envelope(VIEW) : envelope({ data: [ACTIVE_SUBJECT], meta: PAGE_META })),
    );
    mockPost
      .mockRejectedValueOnce(lostResponse)
      .mockResolvedValueOnce(envelope({ ...ACTIVE_SUBJECT, status: 'archived' }));
    renderScreen(<SubjectVersionsPage />);
    await user.click(await screen.findByRole('button', { name: 'Archive Mathematics' }));

    expect(await screen.findByText(/could not confirm whether the subject was archived/)).toBeInTheDocument();
    expect(screen.queryByText(/was not archived/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Subject archived\./)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Archive Mathematics' }));
    expect(await screen.findByText(/Subject archived\. Existing grades and assignments still show it\./)).toBeInTheDocument();

    const [url, body, first] = mockPost.mock.calls[0] as [string, { intent_id: string }, { headers: Record<string, string> }];
    const [, , retry] = mockPost.mock.calls[1] as [string, unknown, { headers: Record<string, string> }];
    expect(url).toBe(`/academic/subject-versions/${SUBJECT_ID}/archive`);
    expect(first.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(retry.headers['Idempotency-Key']).toBe(first.headers['Idempotency-Key']);
  });
});
