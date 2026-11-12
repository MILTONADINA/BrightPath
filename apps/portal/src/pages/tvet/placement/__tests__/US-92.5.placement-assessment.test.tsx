/**
 * US-92.5 — Assess through approved assessor roles and schemas
 * (BP-BLUEPRINT-0621-AC-001). Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PLACEMENT_ID, apiError, placementRecord, renderScreen, routeGet } from './placementTestUtils';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ locale: { timezone: 'UTC' } }) }));

import PlacementDetail from '../PlacementDetail';

type PostCall = [string, Record<string, unknown>, { headers: Record<string, string> }];

const component = (key: string, label: string, kind: 'numeric' | 'categorical', roles: string[]) => ({
  component_key: key,
  label,
  scale_kind: kind,
  scale_values: kind === 'categorical' ? ['Competent', 'Not yet competent'] : null,
  scale_min: kind === 'numeric' ? '0' : null,
  scale_max: kind === 'numeric' ? '40' : null,
  passing_values: kind === 'categorical' ? ['Competent'] : null,
  passing_min: kind === 'numeric' ? '20' : null,
  weight_percent: null,
  required_roles: roles,
});

const SCHEMA = {
  schema_version: 3,
  accreditor_ref: 'Accreditor rule 2026.1',
  components: [
    component('workplace_safety', 'Workplace safety', 'categorical', ['industry_supervisor']),
    component('technical_skill', 'Technical skill', 'numeric', ['industry_supervisor', 'institution_assessor']),
    component('report', 'Placement report', 'categorical', ['institution_assessor']),
  ],
};

async function chooseRole(user: ReturnType<typeof userEvent.setup>, role: string) {
  await user.click(await screen.findByRole('combobox', { name: /Assessor role/ }));
  await user.click(await screen.findByRole('option', { name: role }));
}

describe('US-92.5 placement assessment', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockGet.mockImplementation(routeGet({ placement: placementRecord({ status: 'ongoing', placement_version: 3 }), requirements: SCHEMA }));
  });

  it('builds the form from the approved schema per role, with no default score', async () => {
    const user = userEvent.setup();
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    expect(await screen.findByText(/Approved schema version 3/)).toBeInTheDocument();
    await chooseRole(user, 'industry_supervisor');
    expect(screen.getByRole('textbox', { name: /Technical skill/ })).toHaveValue('');
    expect(screen.getByText(/Scale 0 to 40/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Placement report/)).not.toBeInTheDocument();
    expect(screen.queryByText(/0-100/)).not.toBeInTheDocument();
    expect(screen.queryByText(/final score|average score/i)).not.toBeInTheDocument();
  });

  it('submits one outcome per required component with schema_version, role and an idempotency key', async () => {
    mockPost.mockResolvedValueOnce({ data: { schema_version: 3, outcomes: [{ id: 'c1', component_key: 'report', role: 'institution_assessor', outcome: 'Competent', schema_version: 3, created_at: '2026-11-01' }, { id: 'c2', component_key: 'technical_skill', role: 'institution_assessor', outcome: '25.5', schema_version: 3, created_at: '2026-11-01' }] } });
    const user = userEvent.setup();
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    await chooseRole(user, 'institution_assessor');
    await user.type(screen.getByRole('textbox', { name: /Technical skill/ }), '25.5');
    await user.click(screen.getByRole('combobox', { name: /Placement report/ }));
    await user.click(await screen.findByRole('option', { name: 'Competent' }));
    await user.click(screen.getByRole('button', { name: 'Record assessment' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, config] = mockPost.mock.calls[0] as PostCall;
    expect(url).toBe(`/tvet/attachments/${PLACEMENT_ID}/assessments`);
    expect(body).toMatchObject({ schema_version: 3, role: 'institution_assessor' });
    expect(body.outcomes).toEqual(
      expect.arrayContaining([
        { component_key: 'technical_skill', outcome: '25.5' },
        { component_key: 'report', outcome: 'Competent' },
      ]),
    );
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/Recorded 2 component outcomes/)).toBeInTheDocument();
  });

  it('does not submit an out-of-scale value', async () => {
    const user = userEvent.setup();
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    await chooseRole(user, 'industry_supervisor');
    await user.type(screen.getByRole('textbox', { name: /Technical skill/ }), '85');
    await user.click(screen.getByRole('button', { name: 'Record assessment' }));
    expect(screen.getByText('Must be at most 40')).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('a PLACEMENT.SCHEMA.MISMATCH refusal lists missing components and required roles', async () => {
    mockPost.mockRejectedValueOnce(
      apiError(422, 'PLACEMENT.SCHEMA.MISMATCH', {
        missing_components: ['workplace_safety'],
        unknown_components: ['score'],
        duplicate_components: [],
        invalid_outcomes: [],
        required: SCHEMA.components.map((c) => ({ component_key: c.component_key, required_roles: c.required_roles })),
      }),
    );
    const user = userEvent.setup();
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    await chooseRole(user, 'industry_supervisor');
    await user.type(screen.getByRole('textbox', { name: /Technical skill/ }), '30');
    await user.click(screen.getByRole('combobox', { name: /Workplace safety/ }));
    await user.click(await screen.findByRole('option', { name: 'Competent' }));
    await user.click(screen.getByRole('button', { name: 'Record assessment' }));
    const alert = await screen.findByText('The submission does not match the approved schema');
    const box = alert.closest('[role="alert"]') as HTMLElement;
    expect(within(box).getByText(/Missing components: Workplace safety/)).toBeInTheDocument();
    expect(within(box).getByText(/Not in the schema: score/)).toBeInTheDocument();
    expect(within(box).getByText(/Technical skill: recorded separately by industry_supervisor and institution_assessor/)).toBeInTheDocument();
  });

  it('an unconfigured schema keeps assessment unavailable', async () => {
    mockGet.mockImplementation(routeGet({ placement: placementRecord({ status: 'ongoing' }), requirements: apiError(409, 'PLACEMENT.SCHEMA.UNCONFIGURED') }));
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    expect(await screen.findByText(/No approved assessment schema is published/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record assessment' })).not.toBeInTheDocument();
  });

  it('a placement that has not started cannot be assessed', async () => {
    mockGet.mockImplementation(routeGet({ placement: placementRecord({ status: 'approved' }), requirements: SCHEMA }));
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    expect(await screen.findByText(/Assessments can be recorded only after the placement has started/)).toBeInTheDocument();
  });
});
