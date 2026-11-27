/**
 * US-44.1 (portal, service journey) - schedule and evidenced completion of an
 * engagement contribution. Spec: features/feature-44-alumni-contribution-model.md
 * (US-44.1, US-44.2 refusals, FR-001, FR-007; Screen Requirements: action
 * absent when not permitted, 409 banner with both versions, live-region
 * announcements, focus returns to the triggering row, 48 px targets).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import {
  ContributionRowActions,
} from '@/pages/alumni/contributions/ContributionRowActions';
import { actionTriggerId, availableRowActions } from '@/pages/alumni/contributions/ContributionRowActions.helpers';
import { classifyContributionError } from '@/lib/api/alumni-contribution-errors';
import { offerAlumniContribution } from '@/lib/api/alumni-contributions';
import {
  ALUMNUS_ID,
  RELATIONSHIP_ID,
  httpError,
  makeDetail,
  makeItem,
  renderWithQuery,
} from './contribution-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const env = vi.hoisted(() => ({ online: true }));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => env.online }));

const SERVICE_ID = 'bbbbbbbb-0000-4000-8000-000000000001';
const offered = makeItem({ id: SERVICE_ID, family: 'engagement', state: 'OFFERED' });
const scheduled = makeItem({ id: SERVICE_ID, family: 'engagement', state: 'SCHEDULED' });

let current = makeDetail({ id: SERVICE_ID, family: 'engagement', state: 'OFFERED' });

beforeEach(() => {
  env.online = true;
  current = makeDetail({ id: SERVICE_ID, family: 'engagement', state: 'OFFERED' });
  api.get.mockReset();
  api.post.mockReset();
  api.get.mockImplementation(() => Promise.resolve({ data: current }));
});

function renderRow(item = offered, onAction = vi.fn()) {
  renderWithQuery(
    <table>
      <tbody>
        <tr id={`contribution-row-${item.id}`} tabIndex={-1}>
          <td>
            <ContributionRowActions item={item} tab="service" onAction={onAction} alumniName="Amina Otieno" />
          </td>
        </tr>
      </tbody>
    </table>,
  );
  return onAction;
}

describe('US-44.1 engagement actions are family- and state-specific', () => {
  it('offers only Schedule on an OFFERED service and only completion on a SCHEDULED one', () => {
    expect(availableRowActions(offered, 'service')).toEqual(['schedule', 'offer']);
    expect(availableRowActions(scheduled, 'service')).toEqual(['complete_service', 'offer']);
    const done = makeItem({ id: SERVICE_ID, family: 'engagement', state: 'COMPLETED_EVIDENCED' });
    expect(availableRowActions(done, 'service')).toEqual(['offer']);
  });

  it('never offers a service transition on goods or money, nor without a relationship', () => {
    expect(availableRowActions(offered, 'goods')).not.toContain('schedule');
    expect(availableRowActions(offered, 'money')).toEqual([]);
    const goodsOnServiceTab = makeItem({ family: 'in_kind', state: 'OFFERED' });
    expect(availableRowActions(goodsOnServiceTab, 'service')).toEqual(['offer']);
    const noRelationship = makeItem({ family: 'engagement', state: 'SCHEDULED', relationship_version_id: null });
    expect(availableRowActions(noRelationship, 'service')).toEqual([]);
  });

  it('renders the action absent, not disabled, and every button has a 48 px target', () => {
    renderRow(scheduled);
    expect(screen.queryByRole('button', { name: 'Schedule service' })).toBeNull();
    const button = screen.getByRole('button', { name: 'Record completed service' });
    expect(button).not.toBeDisabled();
    expect(getComputedStyle(button).minHeight).toBe('48px');
  });
});

describe('US-44.1 schedule a service offer', () => {
  it('POSTs the engagement accept body with an intent and Idempotency-Key, then announces', async () => {
    api.post.mockResolvedValue({ data: { id: SERVICE_ID, state: 'SCHEDULED' } });
    const onAction = renderRow();
    fireEvent.click(screen.getByRole('button', { name: 'Schedule service' }));
    expect(onAction).not.toHaveBeenCalled();
    const input = await screen.findByTestId('schedule-at-input');
    fireEvent.change(input, { target: { value: '2026-05-04T09:30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Schedule service', hidden: false }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe(`/alumni/contributions/${SERVICE_ID}/accept`);
    expect(body).toMatchObject({
      relationship_version_id: RELATIONSHIP_ID,
      // Device-local entry sent as an ISO-8601 instant (backend IsISO8601 strict).
      scheduled_at: new Date('2026-05-04T09:30').toISOString(),
    });
    expect(typeof body.intent_id).toBe('string');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    for (const key of ['amount', 'tax_deductible', 'tax_receipt_issued', 'status', 'completion_evidence_ref']) {
      expect(body).not.toHaveProperty(key);
    }
    await waitFor(() =>
      expect(screen.getByTestId(`contribution-row-live-${SERVICE_ID}`)).toHaveTextContent(/scheduled/i),
    );
    expect(screen.getByTestId(`contribution-row-live-${SERVICE_ID}`)).toHaveTextContent(/not complete/i);
  });

  it('does not send without a scheduled time', async () => {
    renderRow();
    fireEvent.click(screen.getByRole('button', { name: 'Schedule service' }));
    await screen.findByTestId('schedule-at-input');
    const buttons = screen.getAllByRole('button', { name: 'Schedule service' });
    fireEvent.click(buttons[buttons.length - 1]);
    expect(await screen.findByText(/Enter the date and time/)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it.each([
    ['relationship_stale', /relationship has changed or was withdrawn/],
    ['school_calendar_unconfigured', /no configured timezone and calendar/],
  ])('US-44.2 shows the stable refusal %s and saves nothing', async (code, text) => {
    api.post.mockRejectedValue(httpError(409, code));
    renderRow();
    fireEvent.click(screen.getByRole('button', { name: 'Schedule service' }));
    fireEvent.change(await screen.findByTestId('schedule-at-input'), { target: { value: '2026-05-04T09:30' } });
    const buttons = screen.getAllByRole('button', { name: 'Schedule service' });
    fireEvent.click(buttons[buttons.length - 1]);
    const alert = await screen.findByTestId('contribution-failure-refused');
    expect(alert).toHaveAttribute('data-code', code);
    expect(alert).toHaveTextContent(text);
  });

  it('shows both versions in the conflict banner on a 409 state race', async () => {
    api.post.mockImplementation(() => {
      current = makeDetail({ id: SERVICE_ID, family: 'engagement', state: 'SCHEDULED' });
      return Promise.reject(httpError(409, 'contribution_state_conflict'));
    });
    renderRow();
    fireEvent.click(screen.getByRole('button', { name: 'Schedule service' }));
    fireEvent.change(await screen.findByTestId('schedule-at-input'), { target: { value: '2026-05-04T09:30' } });
    const buttons = screen.getAllByRole('button', { name: 'Schedule service' });
    fireEvent.click(buttons[buttons.length - 1]);
    const banner = await screen.findByTestId('contribution-conflict');
    expect(banner).toHaveAttribute('aria-live', 'assertive');
    expect(banner).toHaveTextContent('Your version: Offered');
    await waitFor(() => expect(banner).toHaveTextContent('Current version: Scheduled'));
  });

  it('returns focus to the triggering action after the dialog closes', async () => {
    renderRow();
    fireEvent.click(screen.getByRole('button', { name: 'Schedule service' }));
    await screen.findByTestId('schedule-at-input');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() =>
      expect(document.activeElement?.id).toBe(actionTriggerId('schedule', SERVICE_ID)),
    );
  });
});

describe('US-44.1 record evidenced completion of a scheduled service', () => {
  beforeEach(() => {
    current = makeDetail({ id: SERVICE_ID, family: 'engagement', state: 'SCHEDULED' });
  });

  it('requires an evidence reference before anything is sent', async () => {
    renderRow(scheduled);
    fireEvent.click(screen.getByRole('button', { name: 'Record completed service' }));
    await screen.findByTestId('completion-evidence-input');
    fireEvent.click(screen.getByRole('button', { name: 'Record completion' }));
    expect(await screen.findByText(/evidence reference is required/)).toBeInTheDocument();
    fireEvent.change(screen.getByTestId('completion-evidence-input'), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record completion' }));
    expect(api.post).not.toHaveBeenCalled();
  });

  it('POSTs completion_evidence_ref (trimmed) with the relationship version and intent', async () => {
    api.post.mockResolvedValue({ data: { id: SERVICE_ID, state: 'COMPLETED_EVIDENCED' } });
    renderRow(scheduled);
    fireEvent.click(screen.getByRole('button', { name: 'Record completed service' }));
    fireEvent.change(await screen.findByTestId('completion-evidence-input'), {
      target: { value: '  ATT-2026-041  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Record completion' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe(`/alumni/contributions/${SERVICE_ID}/complete`);
    expect(body).toMatchObject({ relationship_version_id: RELATIONSHIP_ID, completion_evidence_ref: 'ATT-2026-041' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(body).not.toHaveProperty('custody_outcome');
    expect(body).not.toHaveProperty('amount');
    await waitFor(() =>
      expect(screen.getByTestId(`contribution-row-live-${SERVICE_ID}`)).toHaveTextContent(/evidence attached/),
    );
  });

  it('shows a server refusal for missing evidence on the evidence field', async () => {
    api.post.mockRejectedValue(
      Object.assign(new Error('HTTP 400'), {
        response: {
          status: 400,
          data: { error: { code: 'VALIDATION.FAILED', errors: { fields: [{ field: 'completion_evidence_ref' }] } } },
        },
      }),
    );
    renderRow(scheduled);
    fireEvent.click(screen.getByRole('button', { name: 'Record completed service' }));
    fireEvent.change(await screen.findByTestId('completion-evidence-input'), { target: { value: 'X' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record completion' }));
    expect(await screen.findByTestId('contribution-failure-evidence')).toHaveTextContent(
      /Completion needs its own evidence reference/,
    );
  });

  it('offers no completion when the record is not an engagement (contribution_family_invalid guard)', async () => {
    current = makeDetail({ id: SERVICE_ID, family: 'in_kind', state: 'SCHEDULED' });
    renderRow(scheduled);
    fireEvent.click(screen.getByRole('button', { name: 'Record completed service' }));
    expect(await screen.findByTestId('complete-service-unavailable-family')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record completion' })).toBeNull();
  });
});

describe('US-44.1 / US-44.2 contribution client contract', () => {
  it('offers through the spec path POST /alumni/{alumniId}/contributions/offers', async () => {
    api.post.mockResolvedValue({ data: { id: 'x', state: 'OFFERED' } });
    await offerAlumniContribution(ALUMNUS_ID, {
      intent_id: 'intent-1',
      family: 'engagement',
      relationship_version_id: RELATIONSHIP_ID,
      engagement_aggregate_id: 'agg-1',
      description: 'Guest lecture',
    });
    expect(api.post.mock.calls[0][0]).toBe(`/alumni/${ALUMNUS_ID}/contributions/offers`);
  });

  it('classifies the engagement refusal codes as refusals, never as success or a race', () => {
    for (const code of ['relationship_stale', 'school_calendar_unconfigured']) {
      expect(classifyContributionError(httpError(409, code))).toMatchObject({ kind: 'refused', code });
    }
    expect(classifyContributionError(httpError(422, 'contribution_family_invalid'))).toMatchObject({
      kind: 'refused',
      code: 'contribution_family_invalid',
    });
    expect(classifyContributionError(httpError(409, 'contribution_state_conflict')).kind).toBe('conflict');
  });
});
