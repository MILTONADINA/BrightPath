/**
 * US-88.9 — Catalogue is authored as immutable versions and published as a
 * reviewed closure (BP-TERTIARY-PROGRAMME-VERSION / COURSE-VERSION / CATALOGUE-PUBLISH).
 * Staff portal screen: apps/portal/src/pages/tertiary/staff/CatalogueAuthoringPage.tsx
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { AxiosError, AxiosHeaders } from 'axios';

const auth = vi.hoisted(() => ({ roles: ['admin'] as string[], org: 'org-1' as string | null }));
const online = vi.hoisted(() => ({ value: true }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    isLoading: false,
    hasAnyRole: (list: string[]) => list.some((r) => auth.roles.includes(r)),
    getCurrentOrganizationId: () => auth.org,
  }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));
vi.mock('@/lib/api/tertiary-staff', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/tertiary-staff')>('@/lib/api/tertiary-staff');
  return {
    ...actual,
    createProgrammeDraftVersion: vi.fn(),
    offeredProgrammes: vi.fn().mockResolvedValue([{ id: 'p1', name: 'Science', code: 'SCI' }]),
    createCourseDraftVersion: vi.fn(),
    publishCatalogueClosure: vi.fn(),
  };
});

import CatalogueAuthoringPage from '@/pages/tertiary/staff/CatalogueAuthoringPage';
import { withAuthoredDraft } from '@/pages/tertiary/staff/CatalogueAuthoringPage.helpers';
import { closureDiff } from '@/pages/tertiary/staff/catalogue-closure';
import { parseLoadUnits } from '@/pages/tertiary/staff/CourseDraftForm.helpers';
import * as api from '@/lib/api/tertiary-staff';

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

const publishButton = () => screen.getByRole('button', { name: 'Publish catalogue' });

describe('US-88.9 catalogue is authored as immutable versions and published as a reviewed closure', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.roles = ['admin'];
    auth.org = ORG;
    online.value = true;
  });

  it('US-88.9 denies a viewer with neither editor nor publisher authority without disclosing anything', () => {
    auth.roles = ['lecturer'];
    render(<CatalogueAuthoringPage />);
    expect(screen.getByTestId('denied-state')).toBeInTheDocument();
  });

  it('US-88.9 draft-edit authority alone cannot publish: publish is disabled for an editor without the publisher capability', () => {
    auth.roles = ['registrar'];
    render(<CatalogueAuthoringPage />);
    expect(screen.getByRole('form', { name: 'Course draft version' })).toBeInTheDocument();
    expect(screen.getByTestId('publisher-required')).toBeInTheDocument();
    expect(publishButton()).toBeDisabled();
  });

  it('US-88.9 a course draft is created with base 0, exact load units and an intent id, then enters the manifest unreviewed', async () => {
    vi.mocked(api.createCourseDraftVersion).mockResolvedValue({
      status: 'applied', course_key: 'CS101', organization_id: ORG, version: 1,
    });
    render(<CatalogueAuthoringPage />);
    set('course-key', 'CS101');
    set('course-corequisites', 'CS100L');
    set('course-load-units', 'credits=3\ncontact_hours=45');
    fireEvent.submit(screen.getByRole('form', { name: 'Course draft version' }));
    await waitFor(() => expect(api.createCourseDraftVersion).toHaveBeenCalledTimes(1));
    const [input, intentId] = vi.mocked(api.createCourseDraftVersion).mock.calls[0];
    expect(input).toEqual({
      organization_id: ORG, course_key: 'CS101', base_version: 0, prerequisites: [], corequisites: ['CS100L'],
      equivalencies: [], load_units: { credits: 3, contact_hours: 45 },
    });
    expect(typeof intentId).toBe('string');
    expect(await screen.findByTestId('course-draft-result')).toHaveTextContent('Version 1');
    expect(screen.getByLabelText('Reviewed course:CS101')).not.toBeChecked();
    expect((document.getElementById('course-base-version') as HTMLInputElement).value).toBe('1');
  });

  it('US-88.9 a stale base refuses with a typed, plain-language message and the reference id', async () => {
    vi.mocked(api.createProgrammeDraftVersion).mockRejectedValue(apiError(409, 'STALE_PROGRAMME_BASE'));
    render(<CatalogueAuthoringPage />);
    await screen.findByRole('option', { name: 'Science (SCI)' });
    set('academic-programme', 'p1');
    set('programme-key', 'BSC-CS');
    set('programme-components', 'CS101');
    set('programme-effective-from', '2027-01-01');
    fireEvent.submit(screen.getByRole('form', { name: 'Programme draft version' }));
    const alert = await screen.findByTestId('staff-error');
    expect(vi.mocked(api.createProgrammeDraftVersion).mock.calls[0][0]).toMatchObject({ academic_program_id: 'p1' });
    expect(alert).toHaveTextContent('A newer version of this programme exists');
    expect(alert).toHaveTextContent('req-cat');
  });

  it('US-88.9 publishes only a fully reviewed, closed manifest and sends it as one atomic request', async () => {
    vi.mocked(api.publishCatalogueClosure).mockResolvedValue({
      status: 'published', organization_id: ORG, publication_version: 1, item_count: 2,
    });
    render(<CatalogueAuthoringPage />);
    set('manifest-key', 'CS101');
    fireEvent.submit(screen.getByRole('form', { name: 'Add manifest item' }));
    set('manifest-key', 'BSC-CS');
    set('manifest-deps', 'CS101');
    fireEvent.submit(screen.getByRole('form', { name: 'Add manifest item' }));
    expect(publishButton()).toBeDisabled();
    expect(screen.getByTestId('closure-diff')).toHaveTextContent('Not reviewed');
    fireEvent.click(screen.getByLabelText('Reviewed course:CS101'));
    fireEvent.click(screen.getByLabelText('Reviewed course:BSC-CS'));
    expect(screen.getByTestId('closure-diff')).toHaveTextContent('closed and fully reviewed');
    fireEvent.click(publishButton());
    await waitFor(() => expect(api.publishCatalogueClosure).toHaveBeenCalledTimes(1));
    expect(vi.mocked(api.publishCatalogueClosure).mock.calls[0][0]).toEqual({
      organization_id: ORG,
      items: [
        { kind: 'course', id: 'CS101', reviewed: true, depends_on: [] },
        { kind: 'course', id: 'BSC-CS', reviewed: true, depends_on: ['CS101'] },
      ],
    });
    expect(await screen.findByTestId('catalogue-publish-result')).toHaveTextContent('Publication version 1');
  });

  it('US-88.9 offline shows "needs a connection" and keeps publish disabled', () => {
    online.value = false;
    render(<CatalogueAuthoringPage />);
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

  it('US-88.9 a new version of a reviewed item resets its review (changed reference invalidates the attempt)', () => {
    const items = [{ kind: 'course' as const, id: 'C1', reviewed: true, depends_on: [] }];
    expect(withAuthoredDraft(items, { kind: 'course', key: 'C1', version: 2, dependsOn: ['C0'] })).toEqual([
      { kind: 'course', id: 'C1', reviewed: false, depends_on: ['C0'] },
    ]);
  });

  it('US-88.9 load units carry no default: blank, malformed or duplicate kinds are rejected', () => {
    expect(parseLoadUnits('')).toBeNull();
    expect(parseLoadUnits('credits')).toBeNull();
    expect(parseLoadUnits('credits=3\ncredits=4')).toBeNull();
    expect(parseLoadUnits('credits=-1')).toBeNull();
    expect(parseLoadUnits('credits=3')).toEqual({ credits: 3 });
  });
});
