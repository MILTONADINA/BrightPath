/**
 * US-90.5 (BP-BLUEPRINT-0583-AC-001): the registrar sees the content-addressed
 * projection (digest, rule version, lineage) and can recompute it only when a
 * scale and rule are configured; the mutable cumulative_gpa cache is never the
 * source shown.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { apiError, renderWithClient } from '../scale/feature90TestUtils';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

import { GpaProjectionViewer } from './GpaProjectionViewer';

const STUDENT = '7d0c2f4e-1a2b-4c3d-8e9f-0a1b2c3d4e5f';
const PROJECTION = {
  id: 'p2', student_id: STUDENT, version_no: 2, rule_version_no: 4, content_address: 'c'.repeat(64),
  source_count: 9, gpa: '3.10', total_credits: '30.00', total_grade_points: '93.00',
  supersedes: 'p1', created_at: '2026-11-02T10:00:00.000Z',
};
const SCALE = {
  id: 's1', version_no: 1,
  spec: {
    input_unit: 'percent', resolution_places: 0, domain_min: '0', domain_max: '100', rounding: null,
    bands: [
      { label: 'P', lower: '0', upper: '59', lower_inclusive: true, upper_inclusive: true, points: '1' },
      { label: 'D', lower: '60', upper: '100', lower_inclusive: true, upper_inclusive: true, points: '5' },
    ],
  },
};

function routeGets(readiness: unknown, projection: () => Promise<unknown>) {
  get.mockImplementation((url: string) => {
    if (url === '/grades/transcript-readiness/gpa') return Promise.resolve({ data: readiness });
    if (url === '/grades/scale-versions/current') return Promise.resolve({ data: SCALE });
    if (url.endsWith('/current')) return projection();
    return Promise.reject(apiError(404, 'NOT_FOUND', 'no'));
  });
}

async function showStudent() {
  renderWithClient(<GpaProjectionViewer />);
  fireEvent.change(screen.getByLabelText('Student ID'), { target: { value: STUDENT } });
  fireEvent.click(screen.getByRole('button', { name: 'Show projection' }));
}

describe('US-90.5 GPA projection viewer', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('shows digest, rule version, source count, lineage and the configured scale maximum', async () => {
    routeGets({ status: 'ready' }, () => Promise.resolve({ data: PROJECTION }));
    await showStudent();
    expect(await screen.findByText(PROJECTION.content_address)).toBeTruthy();
    expect(screen.getByText('3.10 (scale maximum 5)')).toBeTruthy();
    expect(screen.getByRole('rowheader', { name: 'GPA rule version' }).nextElementSibling?.textContent).toBe('4');
    expect(screen.getByRole('rowheader', { name: 'Frozen source results' }).nextElementSibling?.textContent).toBe('9');
    expect(screen.getByText('Supersedes projection p1')).toBeTruthy();
    expect(get.mock.calls.some(([url]) => String(url).includes('cumulative'))).toBe(false);
  });

  it('shows "No GPA projection published yet" when the student has none', async () => {
    routeGets({ status: 'ready' }, () => Promise.reject(apiError(404, 'NOT_FOUND', 'No GPA projection for this student')));
    await showStudent();
    expect(await screen.findByText('No GPA projection published yet for this student.')).toBeTruthy();
  });

  it('names the missing authorities and offers no recompute when GPA is not configured', async () => {
    routeGets({ status: 'not_configured', operation: 'gpa', missing: ['gpa_rule'] }, () =>
      Promise.reject(apiError(404, 'NOT_FOUND', 'none')));
    await showStudent();
    expect(await screen.findByText(/GPA cannot be calculated: GPA rule not configured\./)).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Recompute' }) as HTMLButtonElement).disabled).toBe(true);
    expect(post).not.toHaveBeenCalled();
  });

  it('does not query a projection for a malformed student id', () => {
    routeGets({ status: 'ready' }, () => Promise.resolve({ data: PROJECTION }));
    renderWithClient(<GpaProjectionViewer />);
    fireEvent.change(screen.getByLabelText('Student ID'), { target: { value: 'not-an-id' } });
    expect((screen.getByRole('button', { name: 'Show projection' }) as HTMLButtonElement).disabled).toBe(true);
    expect(get.mock.calls.some(([url]) => String(url).includes('/gpa-projections/'))).toBe(false);
  });
});
