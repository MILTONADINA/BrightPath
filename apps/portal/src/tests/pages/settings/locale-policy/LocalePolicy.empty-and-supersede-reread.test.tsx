/**
 * Feature 24 FR-006 on the Class Levels and Subjects screens (ledger BM-141,
 * BM-157): an empty list is stated only from a read that succeeded and is not
 * being asked again, and a confirmed supersede is followed by a new read of the
 * list.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { emittable } from '@/tests/support/capability-stand-in';

const ORG = '70000000-0000-4000-8000-000000000024';
const VARIANT = '70000000-0000-4000-8000-0000000000aa';
const mockGet = vi.fn();
const mockPost = vi.fn();
// The supersede actions go through `request`.
const mockRequest = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (url: string, config?: unknown) => withSchoolVariants(mockGet, () => VIEW.variants)(url, config),
    post: (...args: unknown[]) => mockPost(...args),
    request: (...args: unknown[]) => mockRequest(...args),
  },
}));
const admission = vi.hoisted(() => ({ operations: new Set<string>() }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (operation: string) => emittable(admission.operations).has(operation),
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
  institution_type: 'school',
  jurisdiction: { status: 'not_configured', country_code: null, matrix_version: null, rights_deadline_policy_ref: null, retention_policy_ref: null },
  variants: [{ id: VARIANT, kind: 'curriculum', code: 'SCH', name: 'School variant', version: '1', availability: 'available' }],
  variants_truncated: false,
};
const SUBJECT = {
  id: '71000000-0000-4000-8000-000000000001',
  organization_id: ORG,
  code: 'MATH',
  name: 'Mathematics',
  curriculum_version: '2027',
  schema_variant_id: VARIANT,
  status: 'active',
  version_no: 1,
  effective_from: '2027-01-01',
  effective_to: null,
};
const LEVEL = {
  id: '72000000-0000-4000-8000-000000000001',
  organization_id: ORG,
  schema_variant_id: VARIANT,
  status: 'current',
  version_no: 1,
  effective_from: '2027-01-01',
  effective_to: null,
  levels: [{ id: '73000000-0000-4000-8000-000000000001', code: 'G1', name: 'Grade 1', ordinal: 1 }],
};

/** What the server holds; a test changes it, or makes the list read wait. */
let rows: object[] = [];
let listRead: (() => Promise<unknown>) | null = null;
let listReads = 0;

const page = () => envelope({ data: rows, meta: { nextCursor: null, complete: true } });

const SCREENS = [
  {
    screen: 'Class Levels',
    Page: LevelStructuresPage,
    operation: 'BP-ACADEMIC-LEVEL-001',
    list: '/academic/level-structures',
    empty: 'No levels yet.',
    row: LEVEL,
    next: { ...LEVEL, id: '72000000-0000-4000-8000-000000000002', version_no: 2 },
    action: 'Supersede level structure',
    confirmed: 'Level structure saved as version 2.',
    shows: 'Version 2 — In force',
  },
  {
    screen: 'Subjects',
    Page: SubjectVersionsPage,
    operation: 'BP-ACADEMIC-SUBJECT-001',
    list: '/academic/subject-versions',
    empty: 'No subjects yet.',
    row: SUBJECT,
    next: { ...SUBJECT, id: '71000000-0000-4000-8000-000000000002', version_no: 2, name: 'Mathematics 2' },
    action: 'Supersede subject MATH',
    confirmed: 'Subject MATH superseded: version 2 is saved.',
    shows: 'Mathematics 2',
  },
];

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => value });
}
const connect = (value: boolean) => {
  setOnline(value);
  act(() => window.dispatchEvent(new Event(value ? 'online' : 'offline')));
};
const settle = () => act(() => new Promise<void>((r) => setTimeout(r, 30)));

describe.each(SCREENS)('INV-AUTHZ-321 BP-GLOBAL-AC-005 $screen: FR-006 reads', (s) => {
  const mount = () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <s.Page />
      </QueryClientProvider>,
    );
  };

  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockRequest.mockReset();
    admission.operations = new Set([s.operation]);
    rows = [];
    listRead = null;
    listReads = 0;
    setOnline(true);
    mockGet.mockImplementation((url: string) => {
      if (url === '/settings/locale-policy') return Promise.resolve(envelope(VIEW));
      if (url === s.list) {
        listReads += 1;
        return listRead ? listRead() : Promise.resolve(page());
      }
      return Promise.resolve(envelope({ on_date: '2027-02-01', version: null, data: rows, meta: { complete: true } }));
    });
  });
  afterEach(() => connect(true));

  it('does not state an empty list offline, while it is read again, or after that read fails', async () => {
    mount();
    expect(await screen.findByText(s.empty)).toBeInTheDocument();
    connect(false);
    expect(screen.queryByText(s.empty)).not.toBeInTheDocument();
    let fail: (reason: unknown) => void = () => undefined;
    listRead = () => new Promise((_resolve, reject) => (fail = reject));
    connect(true);
    await waitFor(() => expect(listReads).toBe(2));
    expect(screen.queryByText(s.empty)).not.toBeInTheDocument();
    await act(async () => fail({ response: { status: 503 } }));
    await settle();
    expect(screen.queryByText(s.empty)).not.toBeInTheDocument();
    listRead = null;
    fireEvent.click(screen.getByRole('button', { name: 'Reload the list' }));
    expect(await screen.findByText(s.empty)).toBeInTheDocument();
  });

  it('reads the list again after a confirmed supersede and keeps the confirmation', async () => {
    const user = userEvent.setup();
    rows = [s.row];
    mount();
    await user.click(await screen.findByRole('button', { name: s.action }));
    const form = screen.getByRole('form', { name: s.action });
    fireEvent.change(within(form).getByLabelText('New effective from (YYYY-MM-DD)'), {
      target: { value: '2028-01-01' },
    });
    mockRequest.mockImplementation(() => {
      rows = [s.next];
      return Promise.resolve(envelope(s.next));
    });
    const before = listReads;
    fireEvent.submit(form);
    await waitFor(() => expect(listReads).toBeGreaterThan(before));
    expect(await screen.findByText(s.shows)).toBeInTheDocument();
    expect(screen.getByText(s.confirmed)).toBeInTheDocument();
    expect(mockRequest).toHaveBeenCalledTimes(1);
  });
});

describe('INV-AUTHZ-321 BP-GLOBAL-AC-005: an unconfirmed create does not restate the old empty list', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    setOnline(true);
    rows = [];
    listRead = null;
    listReads = 0;
    mockGet.mockImplementation((url: string) => {
      if (url === '/settings/locale-policy') return Promise.resolve(envelope(VIEW));
      if (url.endsWith('/in-force'))
        return Promise.resolve(envelope({ on_date: '2027-02-01', version: null, data: [], meta: { complete: true } }));
      listReads += 1;
      return listRead ? listRead() : Promise.resolve(page());
    });
    mockPost.mockRejectedValue({ response: { status: 503 } });
  });

  it.each([
    {
      screen: 'Class Levels',
      Page: LevelStructuresPage,
      empty: 'No levels yet.',
      save: 'Save level structure',
      entries: [['Effective from (YYYY-MM-DD)', '2027-01-01'], ['Levels, one per line as CODE, Name', 'G1, Grade 1']],
    },
    {
      screen: 'Subjects',
      Page: SubjectVersionsPage,
      empty: 'No subjects yet.',
      save: 'Create subject',
      entries: [['Subject code', 'MATH'], ['Subject name', 'Mathematics'], ['Curriculum version', '2027'], ['Effective from (YYYY-MM-DD)', '2027-01-01']],
    },
  ])('$screen', async ({ Page, empty, save, entries }) => {
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <Page />
      </QueryClientProvider>,
    );
    expect(await screen.findByText(empty)).toBeInTheDocument();
    for (const [label, value] of entries) fireEvent.change(screen.getByLabelText(label), { target: { value } });
    await user.click(screen.getByLabelText('Adopted variant'));
    await user.click(await screen.findByRole('option', { name: 'School variant (version 1)' }));
    listRead = () => new Promise(() => undefined);
    await user.click(screen.getByRole('button', { name: save }));
    expect(await screen.findByText(/We could not confirm/)).toBeInTheDocument();
    await waitFor(() => expect(listReads).toBe(2));
    expect(screen.queryByText(empty)).not.toBeInTheDocument();
  });
});
