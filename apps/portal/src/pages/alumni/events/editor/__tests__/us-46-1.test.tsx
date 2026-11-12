// US-46.1: create an event with an unambiguous local interval and a validated
// location (AC BP-BLUEPRINT-0700-AC-001). Written for the integrator; not run here.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { AlumniEventEditor } from '../AlumniEventEditor';
import {
  EVENT_ID,
  FORBIDDEN_EVENT_KEYS,
  LOCATION_REF,
  ORG_ID,
  VENUE_REF,
  apiError,
  callOf,
  clickButton,
  eventView,
  fillBasics,
  fillInterval,
  networkError,
  renderWithClient,
  typeInto,
  versionRow,
} from './alumniEventEditorTestKit';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', organization_id: '11111111-1111-4111-8111-111111111111' } }),
}));
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Cairo' }, isLoading: false }),
}));

let server = eventView(versionRow());

beforeEach(() => {
  server = eventView(versionRow());
  api.get.mockImplementation(async () => ({ data: server }));
});
afterEach(() => vi.clearAllMocks());

describe('US-46.1 local interval and validated location', () => {
  it('US-46.1 states the school time zone and sends only DTO fields (no timezone, no free-text place)', async () => {
    api.post.mockImplementation(async (_url: string, body: Record<string, unknown>) => {
      server = eventView(versionRow({ local_start: String(body.local_start), local_end: String(body.local_end) }));
      return { data: server };
    });
    renderWithClient(<AlumniEventEditor />);
    expect(screen.getByRole('note', { name: 'School time zone' })).toHaveTextContent('Africa/Cairo');
    fillBasics();
    fillInterval(['2026-12-12', '18:00'], ['2026-12-12', '21:00']);
    clickButton('Save draft');
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const { url, body, key } = callOf(api.post);
    expect(url).toBe('/alumni/events');
    expect(body).toMatchObject({
      organization_id: ORG_ID,
      title: 'Class reunion',
      event_type: 'reunion',
      local_start: '2026-12-12T18:00',
      local_end: '2026-12-12T21:00',
    });
    for (const forbidden of FORBIDDEN_EVENT_KEYS) expect(body).not.toHaveProperty(forbidden);
    expect(body.intent_id).toBe(key);
    expect(await screen.findByText('Draft version 1 saved.')).toBeInTheDocument();
  });

  it('US-46.1 warns that a time inside the Africa/Cairo spring-forward gap never happens', () => {
    renderWithClient(<AlumniEventEditor />);
    fillInterval(['2026-04-24', '00:30'], ['2026-04-24', '02:00']);
    expect(screen.getByTestId('interval-problem')).toHaveTextContent('clocks move forward');
  });

  it('US-46.1 refuses to guess a time that happens twice when clocks go back', () => {
    renderWithClient(<AlumniEventEditor />);
    fillInterval(['2026-10-29', '23:30'], ['2026-10-30', '01:00']);
    const alert = screen.getByTestId('interval-problem');
    expect(alert).toHaveTextContent('This time happens twice because clocks change');
    expect(alert).toHaveTextContent('never picks one of the two clock readings');
  });

  it('US-46.1 publishing a date-only draft names the interval and location contracts', async () => {
    api.post.mockImplementation(async (url: string) => {
      if (url === '/alumni/events') {
        server = eventView(versionRow({ local_start: '2026-12-12' }));
        return { data: server };
      }
      throw apiError(422, 'ALUMNI.EVENT.PUBLICATION_REFUSED', {
        missing: ['interval_contract', 'location_contract', 'policy_contract'],
        interval_code: 'local_time_date_only',
      });
    });
    renderWithClient(<AlumniEventEditor />);
    fillBasics();
    typeInto(/^Start date/, '2026-12-12');
    clickButton('Save draft');
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(callOf(api.post).body.local_start).toBe('2026-12-12');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Publish version 1' })).toBeEnabled());
    clickButton('Publish version 1');
    const refused = await screen.findByTestId('editor-refused');
    expect(refused).toHaveTextContent('Time: give a start and an end with a time of day');
    expect(refused).toHaveTextContent('Place: pick a venue or confirm the external place before publishing.');
    expect(refused).toHaveTextContent('A date alone is not enough. Add a time of day.');
    expect(callOf(api.post, 1).url).toBe(`/alumni/events/${EVENT_ID}/versions/1/publish`);
  });

  it('US-46.1 confirms a school venue into a location reference; external places stay disabled', async () => {
    api.post.mockResolvedValue({ data: { location_ref_id: LOCATION_REF, kind: 'SCHOOL_VENUE' } });
    renderWithClient(<AlumniEventEditor />);
    expect(screen.getByLabelText('External place (not available)')).toBeDisabled();
    expect(screen.queryByLabelText(/^Location$/)).toBeNull();
    typeInto(/School venue reference/, VENUE_REF);
    clickButton('Confirm venue');
    expect(await screen.findByTestId('location-confirmed')).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledTimes(1);
    const { url, body, key } = callOf(api.post);
    expect(url).toBe('/alumni/event-locations/validate');
    expect(body).toEqual({ organization_id: ORG_ID, kind: 'SCHOOL_VENUE', venue_ref: VENUE_REF, intent_id: key });
  });

  it('US-46.1 an unknown outcome offers Check status, which replays the same intent', async () => {
    api.post.mockRejectedValueOnce(networkError()).mockImplementationOnce(async () => {
      server = eventView(versionRow({ local_start: '2026-12-12T18:00', local_end: '2026-12-12T21:00' }));
      return { data: server };
    });
    renderWithClient(<AlumniEventEditor />);
    fillBasics();
    fillInterval(['2026-12-12', '18:00'], ['2026-12-12', '21:00']);
    clickButton('Save draft');
    expect(await screen.findByTestId('editor-indeterminate')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save draft' })).toBeDisabled();
    clickButton('Check status');
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(callOf(api.post, 1).key).toBe(callOf(api.post, 0).key);
    expect(callOf(api.post, 1).body).toEqual(callOf(api.post, 0).body);
  });
});
