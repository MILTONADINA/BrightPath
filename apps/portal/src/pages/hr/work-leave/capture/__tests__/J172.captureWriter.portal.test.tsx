/**
 * J172 (feature 43, PROVISIONAL 2026-12-30, AC5): the routed capture settings
 * screen of the named grant holder, its school from the session, and its way in.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { get, put, school } = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), school: { id: null as string | null } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, put } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => school.id }) }));

import CaptureSettingsManagePage from '../CaptureSettingsManagePage';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import { setOnline } from '../../time/__tests__/time-fixtures';

const SCHOOL = '20000000-0000-4000-8000-000000000001';
const ROUTE = '/hr/work-leave/capture-settings';
const row = (channel: string, changeable: boolean, enabled = false, updated_at: string | null = null) => ({
  channel, enabled, changeable, updated_at,
  requires: changeable ? null : 'Requires impact assessment and accessible alternative',
});
const settings = (qr = row('QR', true)) => ({
  data: { organization_id: SCHOOL, channels: [qr, row('CARD', true), row('LOCATION', false), row('BIOMETRIC', false)] },
});
const failure = (code: string) => ({ response: { data: { error: { code } } } });
const page = () => render(<MemoryRouter><CaptureSettingsManagePage /></MemoryRouter>);
const toggle = async (channel: string) =>
  within(await screen.findByTestId(`capture-channel-${channel}`)).getByRole('switch');

describe('J172 capture settings writer screen', () => {
  beforeEach(() => {
    get.mockReset();
    put.mockReset();
    school.id = SCHOOL;
    setOnline(true);
  });

  it('reads the session school without a typed id and switches QR on', async () => {
    get.mockResolvedValueOnce(settings()).mockResolvedValue(settings(row('QR', true, true, '2026-12-30T00:00:00.000Z')));
    put.mockResolvedValue({ data: {} });
    page();
    const qr = await toggle('QR');
    expect(get).toHaveBeenCalledWith(`/staff/capture-settings/${SCHOOL}`);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    fireEvent.click(qr);
    await waitFor(() => expect(put).toHaveBeenCalledWith(`/staff/capture-settings/${SCHOOL}/QR`, { enabled: true, expected_updated_at: null }));
    await waitFor(async () => expect(await toggle('QR')).toBeChecked());
  });

  it('offers no switch for location or biometric', async () => {
    get.mockResolvedValue(settings());
    page();
    expect(await toggle('LOCATION')).toBeDisabled();
    expect(await toggle('BIOMETRIC')).toBeDisabled();
  });

  it('announces a stale write and reads again', async () => {
    get.mockResolvedValue(settings());
    put.mockRejectedValue(failure('WORK_LEAVE.VERSION.STALE'));
    page();
    fireEvent.click(await toggle('QR'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/changed since you read it/i);
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));
  });

  it('shows a failed read as an error with a retry, never as off', async () => {
    get.mockRejectedValueOnce(failure('INTERNAL')).mockResolvedValue(settings());
    page();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(screen.queryAllByRole('switch')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(await toggle('QR')).toBeInTheDocument();
  });

  it('says so when the school release does not offer it', async () => {
    get.mockRejectedValue(failure('RELEASE.OPERATION.DISABLED'));
    page();
    expect(await screen.findByRole('alert')).toHaveTextContent("This is not available in your school's release.");
  });

  it('reads nothing when the session names no school', () => {
    school.id = null;
    page();
    expect(screen.getByText(/does not name exactly one/i)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('has a menu entry gated on the stored capability', () => {
    expect(NAV_OPERATION_BINDINGS[ROUTE]).toBe('employment.capture.configure');
    const added: string[] = [];
    addBoundScreenNavItems((item) => added.push(item.href), (href) => href === ROUTE);
    expect(added).toEqual([ROUTE]);
  });
});
