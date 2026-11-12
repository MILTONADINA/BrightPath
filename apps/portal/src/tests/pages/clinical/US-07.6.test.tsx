/**
 * US-07.6 (BP-HEALTH-SCREENING-001): screening observation screen behaviour.
 * Written for the batch run; not executed by the authoring group.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

type Protocol = { protocol_id: string; protocol_version: number; label: string; units: string[] };
const state = vi.hoisted(() => ({
  registry: { options: [] as Protocol[], available: false },
}));

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { post: vi.fn(), patch: vi.fn() },
}));

vi.mock('@/hooks/clinical/useClinicalScreening', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/clinical/useClinicalScreening')>(
    '@/hooks/clinical/useClinicalScreening',
  );
  return { ...actual, useScreeningProtocolRegistry: () => state.registry };
});

import { backendApi } from '@/lib/api/backendApi';
import ScreeningObservationPage from '@/pages/clinical/screening/ScreeningObservationPage';
import { toHoldCode } from '@/hooks/clinical/useClinicalScreening';

const LEARNER = '6f1c2d3e-4a5b-4c6d-8e7f-901234567890';
const GROUP = '7a1c2d3e-4a5b-4c6d-8e7f-901234567891';
const post = backendApi.post as unknown as ReturnType<typeof vi.fn>;

function renderPage() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/clinical/screening?learner_id=${LEARNER}`]}>
        <ScreeningObservationPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function fillMeasurement(user: ReturnType<typeof userEvent.setup>, value: string) {
  await user.click(screen.getByRole('combobox', { name: /approved protocol/i }));
  await user.click(await screen.findByRole('option', { name: /Vision screen \(version 2\)/ }));
  await user.click(screen.getByRole('combobox', { name: /unit/i }));
  await user.click(await screen.findByRole('option', { name: 'logMAR' }));
  const field = screen.getByRole('textbox', { name: /measured value/i });
  await user.clear(field);
  await user.type(field, value);
}

const result = (over: Record<string, unknown>) => ({
  data: {
    id: 'o1',
    observation_group_id: GROUP,
    version_no: 1,
    review_state: 'recorded',
    review_reason_codes: [],
    replayed: false,
    ...over,
  },
});

describe('BPA-CLINICAL US-07.6', () => {
  beforeEach(() => {
    post.mockReset();
    state.registry = {
      options: [{ protocol_id: 'vision', protocol_version: 2, label: 'Vision screen', units: ['logMAR'] }],
      available: true,
    };
  });

  it('BP-HEALTH-SCREENING-AC-001: states a result is not a diagnosis or automatic exclusion', () => {
    renderPage();
    expect(screen.getByTestId('screening-boundary')).toHaveTextContent(
      'A screening result is not a diagnosis and never excludes a learner automatically.',
    );
  });

  it('BP-HEALTH-SCREENING-AC-001: keeps recording disabled with no approved-protocol registry and offers no free unit entry', () => {
    state.registry = { options: [], available: false };
    renderPage();
    expect(screen.getByRole('button', { name: 'Record observation' })).toBeDisabled();
    expect(screen.getByText(/No approved screening protocols are available/)).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /unit/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /dos/i })).not.toBeInTheDocument();
  });

  it('BP-HEALTH-SCREENING-AC-001: sends protocol and unit from the registry with an Idempotency-Key bound to the intent', async () => {
    post.mockResolvedValueOnce(result({}));
    renderPage();
    const user = userEvent.setup();
    await fillMeasurement(user, '0.2');
    await user.click(screen.getByRole('button', { name: 'Record observation' }));

    await screen.findByTestId('screening-recorded');
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe('/clinical/screening-observations');
    expect(body).toEqual({
      learner_id: LEARNER,
      intent_id: expect.any(String),
      protocol_id: 'vision',
      protocol_version: 2,
      measured_value: 0.2,
      measured_unit: 'logMAR',
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('BP-HEALTH-SCREENING-AC-001: shows UNIT_INVALID, PROTOCOL_UNKNOWN and CONSENT_MISSING as a review hold, not a diagnosis', async () => {
    post.mockResolvedValueOnce(
      result({
        review_state: 'review_required',
        review_reason_codes: ['unit_invalid', 'protocol_version_unapproved', 'consent_missing'],
      }),
    );
    renderPage();
    const user = userEvent.setup();
    await fillMeasurement(user, '0.2');
    await user.click(screen.getByRole('button', { name: 'Record observation' }));

    const held = await screen.findByTestId('screening-held');
    expect(held).toHaveTextContent('Held for review');
    expect(held).toHaveTextContent('not a diagnosis and does not exclude the learner');
    const reasons = within(held).getAllByTestId('screening-hold-reason').map((n) => n.textContent);
    expect(reasons).toEqual([
      "The unit isn't accepted by this protocol version.",
      "This protocol version isn't approved for your school.",
      "Screening consent for this learner isn't on record.",
    ]);
    expect(toHoldCode('UNIT_INVALID')).toBe('UNIT_INVALID');
    expect(toHoldCode('something_else')).toBeNull();
  });

  it('BP-HEALTH-SCREENING-AC-001: a typed 422 hold refusal is shown as needing review', async () => {
    post.mockRejectedValueOnce({ response: { data: { error: { code: 'CONSENT_MISSING' } } } });
    renderPage();
    const user = userEvent.setup();
    await fillMeasurement(user, '0.2');
    await user.click(screen.getByRole('button', { name: 'Record observation' }));
    expect(await screen.findByTestId('error-refused')).toHaveTextContent(
      "Not recorded. It needs review first: Screening consent for this learner isn't on record.",
    );
  });

  it('BP-HEALTH-SCREENING-AC-001: a correction appends a version and keeps the earlier one', async () => {
    post.mockResolvedValueOnce(result({}));
    post.mockResolvedValueOnce(result({ id: 'o2', version_no: 2 }));
    renderPage();
    const user = userEvent.setup();
    await fillMeasurement(user, '0.2');
    await user.click(screen.getByRole('button', { name: 'Record observation' }));
    await screen.findByTestId('screening-recorded');

    await fillMeasurement(user, '0.3');
    await user.click(screen.getByRole('button', { name: 'Save correction' }));
    await screen.findByTestId('screening-version-2');

    const [path, body] = post.mock.calls[1];
    expect(path).toBe(`/clinical/screening-observations/${GROUP}/corrections`);
    expect(body).toMatchObject({ base_version_no: 1, measured_value: 0.3 });
    expect(body).not.toHaveProperty('learner_id');
    expect(body.intent_id).not.toBe(post.mock.calls[0][1].intent_id);
    expect(screen.getByTestId('screening-version-2')).toHaveTextContent('Version 2 (current)');
    expect(screen.getByTestId('screening-version-1')).toHaveTextContent('Version 1 (earlier version, kept)');
  });

  it('BP-HEALTH-SCREENING-AC-001: shows the release-disabled response as not available in this release', async () => {
    post.mockRejectedValueOnce({ response: { data: { error: { code: 'RELEASE.OPERATION.DISABLED' } } } });
    renderPage();
    const user = userEvent.setup();
    await fillMeasurement(user, '0.2');
    await user.click(screen.getByRole('button', { name: 'Record observation' }));
    expect(await screen.findByTestId('release-unavailable')).toHaveTextContent('Not available in this release');
    expect(screen.getByRole('button', { name: 'Record observation' })).toBeDisabled();
  });
});
