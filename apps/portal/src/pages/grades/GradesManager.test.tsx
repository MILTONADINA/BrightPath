/**
 * US-90.2 / FR-003 / FR-004 (BP-BLUEPRINT-0580-AC-001): the GradesManager
 * grading scale editor checks every band endpoint below, on and above for
 * integer and fractional inputs, refuses a gap, an overlap or an implicit
 * pre-rounding change before activation, and treats the backend refusal as
 * authoritative.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { apiError, renderWithClient } from './scale/feature90TestUtils';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));
vi.mock('@/hooks/useGrades', () => ({ useGrades: () => ({ data: [], isLoading: false, error: null }) }));
// The editors are under test, so their writes are on (the screen keeps them off: FR-025).
vi.mock('./grade-screen-offers', () => ({ GRADE_CONFIG_WRITES_OFFERED: true, GRADE_MODERATION_OFFERED: true }));
// The published-grades tab (FR-019) is not under test here: not admitted.
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({ useIsOperationAdmitted: () => false }));

import GradesManager from './GradesManager';

function change(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function pick(comboName: string, option: string) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: comboName }));
  fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: option }));
}

async function openScaleEditor() {
  renderWithClient(<MemoryRouter><GradesManager /></MemoryRouter>);
  fireEvent.click(screen.getByRole('tab', { name: 'Grading scale' }));
  await screen.findByText(/No scale configured yet\. Grades are not mapped/);
}

/** Whole-integer, both-inclusive bands: F 0-49, P 50-69, D 70-100. */
function enterWholeIntegerBands() {
  change(/^Input unit/, 'percent');
  change(/^Lowest input/, '0');
  change(/^Highest input/, '100');
  const rows: [string, string, string, string][] = [['F', '0', '49', '0'], ['P', '50', '69', '1'], ['D', '70', '100', '2']];
  rows.forEach(([label, lower, upper, points], i) => {
    fireEvent.click(screen.getByRole('button', { name: 'Add band' }));
    change(`Band ${i + 1} label`, label);
    change(`Band ${label} lower endpoint`, lower);
    change(`Band ${label} upper endpoint`, upper);
    fireEvent.click(screen.getByLabelText(`Band ${label} includes its upper endpoint`));
    change(`Band ${label} grade points`, points);
  });
}

const activateButton = () => screen.getByRole('button', { name: 'Activate scale version' }) as HTMLButtonElement;

describe('GradesManager scale editor', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockImplementation((url: string) => {
      if (url === '/grades/scale-versions/current') {
        return Promise.reject(apiError(422, 'GRADING.SCALE.NOT_CONFIGURED', 'No grading scale is configured for this school'));
      }
      return Promise.reject(apiError(404, 'NOT_FOUND', 'not found'));
    });
  });

  it('GradesManager scale editor BP-BLUEPRINT-0580-AC-001 accepts no gap overlap or implicit pre-rounding change at any grading band endpoint', async () => {
    await openScaleEditor();
    enterWholeIntegerBands();

    // Integer grid: every endpoint below/on/above maps to exactly one band.
    expect(await screen.findByText(/Every one of the 101 representable inputs maps to exactly one band/)).toBeTruthy();
    expect(activateButton().disabled).toBe(false);

    // Fractional inputs on whole-integer bands without a declared rounding stage: a gap.
    pick('Input decimal places', '1');
    expect(await screen.findByText('Gap found')).toBeTruthy();
    expect(screen.getByText('49.1 percent')).toBeTruthy();
    const ranges = screen.getByRole('table', { name: 'Unmapped and overlapping input ranges' });
    expect(within(ranges).getByText('69.1')).toBeTruthy(); // 69.5 lies inside 69.1..69.9
    expect(within(ranges).getByText('69.9')).toBeTruthy();
    expect(activateButton().disabled).toBe(true);

    // Probes immediately below, on and above an endpoint are listed as text.
    const probes = screen.getByRole('table', { name: /Endpoint checks below, on and above/ });
    expect(within(probes).getAllByText('Gap: no band').length).toBeGreaterThan(0);

    // An explicit, declared rounding stage is the only accepted pre-banding change.
    fireEvent.click(screen.getByLabelText('Round the input before banding (half up)'));
    expect(await screen.findByText(/Every one of the 1001 representable inputs maps to exactly one band/)).toBeTruthy();

    post.mockResolvedValueOnce({ data: { id: 'v1', version_no: 1, spec: {} } });
    fireEvent.click(activateButton());
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/grades/scale-versions');
    expect(body).toMatchObject({
      input_unit: 'percent',
      resolution_places: 1,
      domain_min: '0',
      domain_max: '100',
      rounding: { stage: 'before_banding', places: 0, mode: 'half_up' },
    });
    expect(body.bands).toHaveLength(3);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText('Scale version 1 activated.')).toBeTruthy();
  });

  it('US-90.2 refuses an overlap at a shared endpoint before activation', async () => {
    await openScaleEditor();
    enterWholeIntegerBands();
    change('Band P lower endpoint', '49');
    expect(await screen.findByText('Overlap found')).toBeTruthy();
    expect(screen.getByText('49 percent')).toBeTruthy();
    expect(activateButton().disabled).toBe(true);
    expect(post).not.toHaveBeenCalled();
  });

  it('US-90.2 shows the backend activation refusal as authoritative', async () => {
    await openScaleEditor();
    enterWholeIntegerBands();
    post.mockRejectedValueOnce(apiError(422, 'GRADING.SCALE.GAP', 'GRADING.SCALE.GAP: no band covers input 49.5'));
    fireEvent.click(activateButton());
    expect(await screen.findByText('GRADING.SCALE.GAP: no band covers input 49.5')).toBeTruthy();
    expect(screen.getByText('Refused')).toBeTruthy();
  });

  it('US-90.2 shows a denied state without the editor when the scale read is forbidden', async () => {
    get.mockImplementation(() => Promise.reject(apiError(403, 'FORBIDDEN', 'Forbidden')));
    renderWithClient(<MemoryRouter><GradesManager /></MemoryRouter>);
    fireEvent.click(screen.getByRole('tab', { name: 'Grading scale' }));
    expect(await screen.findByText('Access denied')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Activate scale version' })).toBeNull();
  });
});
