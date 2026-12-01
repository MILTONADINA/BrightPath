/**
 * BP-GLOBAL-AC-006 on the two feature-24 screens. The level structure screen
 * (BP-ACADEMIC-LEVEL-001) and the subject screen (BP-ACADEMIC-SUBJECT-001) show
 * the version in force on the SCHOOL's calendar date, which the server decides;
 * the subject form takes an effective date in YYYY-MM-DD and shows it; and the
 * saved message appears only after the server has answered (AC-005).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const ORG = '70000000-0000-4000-8000-000000000024';
const VARIANT = '70000000-0000-4000-8000-0000000000aa';
const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));

import LevelStructuresPage from './LevelStructuresPage';
import SubjectVersionsPage from './SubjectVersionsPage';

const envelope = <T,>(data: T) => ({ data: { success: true, data } });
const VIEW = {
  organization_id: ORG,
  institution_type: 'secondary',
  jurisdiction: { status: 'not_configured', country_code: null, matrix_version: null, rights_deadline_policy_ref: null, retention_policy_ref: null },
  variants: [{ id: VARIANT, kind: 'curriculum', code: 'SCH', name: 'School variant', version: '1', availability: 'available' }],
  variants_truncated: false,
};
const PAGE_META = { nextCursor: null, complete: true };

const STRUCTURE_V2 = {
  id: '71000000-0000-4000-8000-000000000002',
  organization_id: ORG,
  institution_type: 'secondary',
  schema_variant_id: VARIANT,
  version_no: 2,
  status: 'current',
  effective_from: '2027-01-02',
  effective_to: null,
  prior_version_id: '71000000-0000-4000-8000-000000000001',
  levels: [{ id: '72000000-0000-4000-8000-000000000001', code: 'G7', name: 'Grade 7', ordinal: 1 }],
};

const SUBJECT_ACTIVE = {
  id: '73000000-0000-4000-8000-000000000002',
  subject_key: '73000000-0000-4000-8000-0000000000aa',
  organization_id: ORG,
  code: 'MATH',
  name: 'Mathematics',
  curriculum_version: '2027',
  schema_variant_id: VARIANT,
  status: 'active',
  version_no: 2,
  prior_version_id: '73000000-0000-4000-8000-000000000001',
  effective_from: '2027-01-02',
  effective_to: null,
};
const SUBJECT_OLD = {
  id: '73000000-0000-4000-8000-000000000001',
  subject_key: '73000000-0000-4000-8000-0000000000bb',
  organization_id: ORG,
  code: 'BIO',
  name: 'Biology',
  curriculum_version: '2026',
  schema_variant_id: VARIANT,
  status: 'superseded',
  version_no: 1,
  prior_version_id: null,
  effective_from: '2026-06-01',
  effective_to: '2027-01-02',
};

function renderScreen(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('BP-GLOBAL-AC-006 school-date screens (BP-ACADEMIC-LEVEL-001, BP-ACADEMIC-SUBJECT-001)', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('[BP-GLOBAL-AC-006 BP-ACADEMIC-LEVEL-001] shows the level structure version in force on the school date the server decided', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url === '/settings/locale-policy') return Promise.resolve(envelope(VIEW));
      if (url === '/academic/level-structures/in-force')
        return Promise.resolve(envelope({ on_date: '2027-01-02', version: STRUCTURE_V2 }));
      return Promise.resolve(envelope({ data: [STRUCTURE_V2], meta: PAGE_META }));
    });
    renderScreen(<LevelStructuresPage />);
    expect(
      await screen.findByText('In force on 2027-01-02 (school date): version 2.'),
    ).toBeInTheDocument();
  });

  it('[BP-GLOBAL-AC-006 BP-ACADEMIC-LEVEL-001] says when no level structure version is in force on the school date', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url === '/settings/locale-policy') return Promise.resolve(envelope(VIEW));
      if (url === '/academic/level-structures/in-force')
        return Promise.resolve(envelope({ on_date: '2026-12-31', version: null }));
      return Promise.resolve(envelope({ data: [], meta: PAGE_META }));
    });
    renderScreen(<LevelStructuresPage />);
    expect(
      await screen.findByText('No level structure version is in force on 2026-12-31 (school date).'),
    ).toBeInTheDocument();
  });

  it('[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] shows each subject effective date and which version is in force today', async () => {
    mockGet.mockImplementation((url: string) => {
      if (url === '/settings/locale-policy') return Promise.resolve(envelope(VIEW));
      if (url === '/academic/subject-versions/in-force')
        return Promise.resolve(
          envelope({ on_date: '2027-01-02', data: [SUBJECT_ACTIVE], meta: PAGE_META }),
        );
      return Promise.resolve(
        envelope({ data: [SUBJECT_ACTIVE, SUBJECT_OLD], meta: PAGE_META }),
      );
    });
    renderScreen(<SubjectVersionsPage />);
    const table = await screen.findByRole('table', { name: 'Subjects' });
    const rows = within(table).getAllByRole('row');
    const math = rows.find((r) => within(r).queryByText('MATH'));
    const bio = rows.find((r) => within(r).queryByText('BIO'));
    expect(math).toBeDefined();
    expect(bio).toBeDefined();
    expect(within(math as HTMLElement).getByText('2027-01-02')).toBeInTheDocument();
    expect(within(math as HTMLElement).getByText('Yes')).toBeInTheDocument();
    expect(within(bio as HTMLElement).getByText('2026-06-01')).toBeInTheDocument();
    expect(within(bio as HTMLElement).getByText('No')).toBeInTheDocument();
    expect(
      screen.getByText('Subjects in force on 2027-01-02 (school date): 1.'),
    ).toBeInTheDocument();
  });

  it('[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] refuses an effective date that is not YYYY-MM-DD and sends nothing', async () => {
    const user = userEvent.setup();
    mockGet.mockImplementation((url: string) =>
      Promise.resolve(
        url === '/settings/locale-policy'
          ? envelope(VIEW)
          : envelope({ data: [], meta: PAGE_META }),
      ),
    );
    renderScreen(<SubjectVersionsPage />);
    await screen.findByText('No subjects yet.');
    await user.type(screen.getByLabelText('Subject code'), 'MATH');
    await user.type(screen.getByLabelText('Subject name'), 'Mathematics');
    await user.type(screen.getByLabelText('Curriculum version'), '2027');
    await user.type(screen.getByLabelText('Effective from (YYYY-MM-DD)'), '02/01/2027');
    await user.click(screen.getByLabelText('Adopted variant'));
    await user.click(await screen.findByRole('option', { name: 'School variant (version 1)' }));
    await user.click(screen.getByRole('button', { name: 'Create subject' }));
    expect(await screen.findByText('Enter the effective date as YYYY-MM-DD.')).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] the saved message waits for the server answer (AC-005): none while the request is pending', async () => {
    const user = userEvent.setup();
    mockGet.mockImplementation((url: string) =>
      Promise.resolve(
        url === '/settings/locale-policy'
          ? envelope(VIEW)
          : envelope({ data: [], meta: PAGE_META }),
      ),
    );
    let answer: (value: unknown) => void = () => undefined;
    mockPost.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderScreen(<SubjectVersionsPage />);
    await screen.findByText('No subjects yet.');
    await user.type(screen.getByLabelText('Subject code'), 'MATH');
    await user.type(screen.getByLabelText('Subject name'), 'Mathematics');
    await user.type(screen.getByLabelText('Curriculum version'), '2027');
    await user.type(screen.getByLabelText('Effective from (YYYY-MM-DD)'), '2027-01-02');
    await user.click(screen.getByLabelText('Adopted variant'));
    await user.click(await screen.findByRole('option', { name: 'School variant (version 1)' }));
    await user.click(screen.getByRole('button', { name: 'Create subject' }));
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(/created as version/)).not.toBeInTheDocument();
    answer(
      envelope({
        ...SUBJECT_ACTIVE,
        version_no: 1,
        code: 'MATH',
        name: 'Mathematics',
      }),
    );
    expect(await screen.findByText('Subject MATH created as version 1.')).toBeInTheDocument();
  });
});
