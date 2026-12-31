/**
 * US-88.9 — Catalogue is authored as immutable versions and published as a
 * reviewed closure (BP-TERTIARY-PROGRAMME-VERSION / COURSE-VERSION / CATALOGUE-PUBLISH).
 * Staff portal screen: apps/portal/src/pages/tertiary/staff/CatalogueAuthoringPage.tsx
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders } from 'axios';

const auth = vi.hoisted(() => ({ holds: [] as string[], org: 'org-1' as string | null }));
const online = vi.hoisted(() => ({ value: true }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    isLoading: false,
    getCurrentOrganizationId: () => auth.org,
  }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: new Set(auth.holds) }),
}));
vi.mock('@/lib/api/tertiary-staff-choices', () => ({ fetchStaffChoices: vi.fn() }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));
vi.mock('@/lib/api/tertiary-staff', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/tertiary-staff')>('@/lib/api/tertiary-staff');
  return {
    ...actual,
    createProgrammeDraftVersion: vi.fn(),
    createCourseDraftVersion: vi.fn(),
    publishCatalogueClosure: vi.fn(),
  };
});

import CatalogueAuthoringPage from '@/pages/tertiary/staff/CatalogueAuthoringPage';
import { closureDiff } from '@/pages/tertiary/staff/catalogue-closure';
import { readLoadUnits } from '@/pages/tertiary/staff/CourseDraftForm.helpers';
import * as api from '@/lib/api/tertiary-staff';
import { fetchStaffChoices, type StaffChoice } from '@/lib/api/tertiary-staff-choices';

const ORG = '11111111-1111-4111-8111-111111111111';

function set(id: string, value: string) {
  fireEvent.change(document.getElementById(id) as HTMLInputElement, { target: { value } });
}

function apiError(status: number, code: string) {
  return new AxiosError('refused', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: 'refused',
    data: { success: false, data: null, error: { code, message: 'server text' } },
    headers: { 'x-request-id': 'req-cat' },
    config: { headers: new AxiosHeaders() },
  });
}

/** Picks options by their visible names, as a person does. */
async function pick(id: string, ...names: string[]) {
  const box = document.getElementById(id) as HTMLInputElement;
  await waitFor(() => expect(box).toBeEnabled());
  fireEvent.mouseDown(box);
  for (const name of names) fireEvent.click(await screen.findByRole('option', { name }));
  fireEvent.blur(box);
}

const course = (id: string, version = 1, depends_on: string[] = [], drafted_by_you = false): StaffChoice => ({
  id, label: `${id} (v${version})`, version, kind: 'course', depends_on, drafted_by_you,
});
const lists: Record<string, StaffChoice[]> = {};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><CatalogueAuthoringPage /></QueryClientProvider>);
}

const publishButton = () => screen.getByRole('button', { name: 'Publish catalogue' });

describe('US-88.9 catalogue is authored as immutable versions and published as a reviewed closure', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.holds = ['CURRICULUM_EDIT', 'tertiary.programme.publish'];
    auth.org = ORG;
    online.value = true;
    Object.assign(lists, {
      course: [course('CS100L')], programme: [], academic_programme: [{ id: 'p1', label: 'Science (SCI)' }],
      load_kind: [{ id: 'credits', label: 'credits' }, { id: 'contact_hours', label: 'contact hours' }],
      items: [course('CS101'), { ...course('BSC-CS', 1, ['CS101']), kind: 'programme' }],
    });
    vi.mocked(fetchStaffChoices).mockImplementation((list, query) =>
      Promise.resolve([...lists[list === 'catalogue-items' ? 'items' : query.kind]]));
  });

  it('US-88.9 denies a viewer who holds neither capability and asks the server nothing', () => {
    auth.holds = [];
    renderPage();
    expect(screen.getByTestId('denied-state')).toBeInTheDocument();
    expect(fetchStaffChoices).not.toHaveBeenCalled();
  });

  it('US-88.9 each part shows only to the holder of its own capability', () => {
    auth.holds = ['CURRICULUM_EDIT'];
    const editor = renderPage();
    expect(screen.getByRole('form', { name: 'Course draft version' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publish catalogue' })).not.toBeInTheDocument();
    editor.unmount();
    auth.holds = ['tertiary.programme.publish'];
    renderPage();
    expect(screen.queryByRole('form', { name: 'Course draft version' })).not.toBeInTheDocument();
    expect(publishButton()).toBeDisabled();
  });

  it('US-88.9 a new course is created from base 0 with picked courses and one box per load kind', async () => {
    vi.mocked(api.createCourseDraftVersion).mockResolvedValue({
      status: 'applied', course_key: 'CS101', organization_id: ORG, version: 1,
    });
    renderPage();
    await pick('course-corequisites', 'CS100L (v1)');
    set('course-key', 'CS101');
    set('course-load-credits', '3');
    set('course-load-contact_hours', '45');
    const reads = vi.mocked(fetchStaffChoices).mock.calls.length;
    fireEvent.submit(screen.getByRole('form', { name: 'Course draft version' }));
    await waitFor(() => expect(api.createCourseDraftVersion).toHaveBeenCalledTimes(1));
    const [input, intentId] = vi.mocked(api.createCourseDraftVersion).mock.calls[0];
    expect(input).toEqual({
      organization_id: ORG, course_key: 'CS101', base_version: 0, prerequisites: [], corequisites: ['CS100L'],
      equivalencies: [], load_units: { credits: 3, contact_hours: 45 },
    });
    expect(typeof intentId).toBe('string');
    expect(await screen.findByTestId('course-draft-result')).toHaveTextContent('Version 1');
    await waitFor(() => expect(vi.mocked(fetchStaffChoices).mock.calls.length).toBeGreaterThan(reads));
  });

  it('US-88.9 an existing course is superseded from the latest version, and its code cannot be retyped as new', async () => {
    lists.course = [course('CS101', 4), course('CS100L')];
    vi.mocked(api.createCourseDraftVersion).mockResolvedValue({
      status: 'applied', course_key: 'CS101', organization_id: ORG, version: 5,
    });
    renderPage();
    await waitFor(() => expect(document.getElementById('course-load-credits')).not.toBeNull());
    set('course-key', 'CS101');
    set('course-load-credits', '3');
    expect(await screen.findByText(/This code is in use/)).toBeInTheDocument();
    fireEvent.submit(screen.getByRole('form', { name: 'Course draft version' }));
    expect(api.createCourseDraftVersion).not.toHaveBeenCalled();
    await pick('course-existing', 'CS101 (v4)');
    expect(screen.getByTestId('course-base')).toHaveTextContent('Replaces version 4');
    fireEvent.submit(screen.getByRole('form', { name: 'Course draft version' }));
    await waitFor(() => expect(api.createCourseDraftVersion).toHaveBeenCalledTimes(1));
    expect(vi.mocked(api.createCourseDraftVersion).mock.calls[0][0]).toMatchObject({ course_key: 'CS101', base_version: 4 });
  });

  it('US-88.9 a stale base refuses in plain language, and the lists are read again', async () => {
    vi.mocked(api.createProgrammeDraftVersion).mockRejectedValue(apiError(409, 'STALE_PROGRAMME_BASE'));
    renderPage();
    await pick('academic-programme', 'Science (SCI)');
    set('programme-key', 'BSC-CS');
    await pick('programme-components', 'CS100L (v1)');
    set('programme-effective-from', '2027-01-01');
    lists.programme = [{ ...course('BSC-CS', 1), kind: 'programme' }];
    fireEvent.submit(screen.getByRole('form', { name: 'Programme draft version' }));
    const alert = await screen.findByTestId('staff-error');
    expect(vi.mocked(api.createProgrammeDraftVersion).mock.calls[0][0]).toMatchObject({
      academic_program_id: 'p1', programme_key: 'BSC-CS', base_version: 0, components: ['CS100L'],
    });
    expect(alert).toHaveTextContent('A newer version of this programme exists');
    expect(alert).toHaveTextContent('req-cat');
    expect(await screen.findByText(/This code is in use/)).toBeInTheDocument();
  });

  it('US-88.9 without a registration policy the form says so and saves nothing', async () => {
    lists.load_kind = [];
    renderPage();
    expect(await screen.findByTestId('load-kinds-empty')).toBeInTheDocument();
  });

  it('US-88.9 publishes only a fully reviewed, closed manifest and sends it as one atomic request', async () => {
    vi.mocked(api.publishCatalogueClosure).mockResolvedValue({
      status: 'published', organization_id: ORG, publication_version: 1, item_count: 2,
    });
    renderPage();
    await pick('manifest-items', 'programme: BSC-CS (v1)');
    expect(screen.getByTestId('closure-diff')).toHaveTextContent('needs CS101');
    fireEvent.click(screen.getByRole('button', { name: 'Add all' }));
    expect(publishButton()).toBeDisabled();
    expect(screen.getByTestId('closure-diff')).toHaveTextContent('Not reviewed');
    fireEvent.click(screen.getByLabelText('Reviewed course:CS101'));
    fireEvent.click(screen.getByLabelText('Reviewed programme:BSC-CS'));
    expect(screen.getByTestId('closure-diff')).toHaveTextContent('closed and fully reviewed');
    fireEvent.click(publishButton());
    await waitFor(() => expect(api.publishCatalogueClosure).toHaveBeenCalledTimes(1));
    expect(vi.mocked(api.publishCatalogueClosure).mock.calls[0][0]).toEqual({
      organization_id: ORG,
      items: [
        { kind: 'course', id: 'CS101', reviewed: true, depends_on: [] },
        { kind: 'programme', id: 'BSC-CS', reviewed: true, depends_on: ['CS101'] },
      ],
    });
    expect(await screen.findByTestId('catalogue-publish-result')).toHaveTextContent('Publication version 1');
  });

  it('US-88.9 a person is not offered their own drafts and is told why', async () => {
    lists.items = [course('CS101', 1, [], true), course('CS102')];
    renderPage();
    expect(await screen.findByTestId('own-drafts')).toHaveTextContent('1 item has a version you wrote');
    fireEvent.click(screen.getByRole('button', { name: 'Add all' }));
    expect(screen.getByLabelText('Reviewed course:CS102')).toBeInTheDocument();
    expect(screen.queryByLabelText('Reviewed course:CS101')).not.toBeInTheDocument();
  });

  it('US-88.9 a new version of a reviewed item is unreviewed again', async () => {
    vi.mocked(api.createCourseDraftVersion).mockResolvedValue({
      status: 'applied', course_key: 'CS900', organization_id: ORG, version: 1,
    });
    lists.items = [course('CS101')];
    renderPage();
    await pick('manifest-items', 'course: CS101 (v1)');
    fireEvent.click(screen.getByLabelText('Reviewed course:CS101'));
    expect(publishButton()).toBeEnabled();
    lists.items = [course('CS101', 2)];
    set('course-key', 'CS900');
    set('course-load-credits', '1');
    fireEvent.submit(screen.getByRole('form', { name: 'Course draft version' }));
    await waitFor(() => expect(screen.getByLabelText('Reviewed course:CS101')).not.toBeChecked());
    expect(publishButton()).toBeDisabled();
  });

  it('US-88.9 offline shows "needs a connection" and keeps publish disabled', () => {
    online.value = false;
    renderPage();
    expect(screen.getByTestId('needs-connection')).toBeInTheDocument();
    expect(publishButton()).toBeDisabled();
  });

  it('US-88.9 closure diff flags missing, unreviewed, duplicate and self dependencies', () => {
    const diff = closureDiff([
      { kind: 'programme', id: 'P1', reviewed: true, depends_on: ['C1', 'C9'] },
      { kind: 'course', id: 'C1', reviewed: false, depends_on: [] },
      { kind: 'course', id: 'C1', reviewed: true, depends_on: ['C1'] },
    ]);
    expect(diff.closed).toBe(false);
    expect(diff.missingDependencies).toEqual([{ item: 'programme:P1', missing: ['C9'] }]);
    expect(diff.unreviewed).toEqual(['course:C1']);
    expect(diff.duplicates).toEqual(['course:C1']);
    expect(diff.selfDependencies).toEqual(['course:C1']);
    expect(closureDiff([]).closed).toBe(false);
  });

  it('US-88.9 load units carry no default: nothing given or a malformed value is rejected', () => {
    expect(readLoadUnits({})).toBeNull();
    expect(readLoadUnits({ credits: ' ' })).toBeNull();
    expect(readLoadUnits({ credits: '-1' })).toBeNull();
    expect(readLoadUnits({ credits: '3', contact_hours: '1.5' })).toBeNull();
    expect(readLoadUnits({ credits: '3', contact_hours: '' })).toEqual({ credits: 3 });
  });
});
