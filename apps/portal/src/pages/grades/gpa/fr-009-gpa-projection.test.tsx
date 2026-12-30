/**
 * FR-009 (BP-BLUEPRINT-0583-001): a GPA projection is content-addressed and
 * versioned with lineage. Recompute sends only an idempotency key; the same
 * inputs return the same projection (no new version); a changed address
 * supersedes the prior version; a concurrent publication is an explicit
 * conflict that asks for a reload.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { apiError, renderWithClient } from '../scale/feature90TestUtils';
import type { GpaProjection } from '@/lib/api/transcript-gpa-config';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

import { GpaProjectionViewer } from './GpaProjectionViewer';
import { projectionOutcome } from './GpaProjectionViewer.helpers';

const STUDENT = '7d0c2f4e-1a2b-4c3d-8e9f-0a1b2c3d4e5f';
const V1: GpaProjection = {
  id: 'p1', student_id: STUDENT, version_no: 1, rule_version_no: 2,
  content_address: 'a'.repeat(64), source_count: 6, gpa: '2.75', total_credits: '24.00',
  total_grade_points: '66.00', supersedes: null, created_at: '2026-11-01T10:00:00.000Z',
};
const V2: GpaProjection = { ...V1, id: 'p2', version_no: 2, content_address: 'b'.repeat(64), supersedes: 'p1', gpa: '2.80' };

function routeGets(projection: () => Promise<unknown>) {
  get.mockImplementation((url: string) => {
    if (url === '/grades/transcript-readiness/gpa') return Promise.resolve({ data: { status: 'ready' } });
    if (url === '/grades/scale-versions/current') return Promise.reject(apiError(403, 'FORBIDDEN', 'no'));
    if (url.endsWith('/current')) return projection();
    return Promise.reject(apiError(404, 'NOT_FOUND', 'no'));
  });
}

async function showStudent() {
  renderWithClient(<GpaProjectionViewer />);
  fireEvent.change(screen.getByLabelText('Student ID'), { target: { value: STUDENT } });
  fireEvent.click(screen.getByRole('button', { name: 'Show projection' }));
}

describe('FR-009 GPA projection', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('describes replay, supersession and first publication', () => {
    expect(projectionOutcome(V1, V1)).toMatch(/^Unchanged: the same frozen results and rule give the same content address/);
    expect(projectionOutcome(V1, V2)).toMatch(/supersedes the previous version, which is retained/);
    expect(projectionOutcome(undefined, V1)).toBe('Version 1 published.');
  });

  it('recomputes with only an idempotency key and reports an unchanged content address', async () => {
    routeGets(() => Promise.resolve({ data: V1 }));
    post.mockResolvedValue({ data: V1 });
    await showStudent();
    expect(await screen.findByText(V1.content_address)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Recompute' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe(`/grades/gpa-projections/students/${STUDENT}`);
    expect(Object.keys(body)).toEqual(['intent_id']);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/^Unchanged:/)).toBeTruthy();
  });

  it('shows a concurrent publication as a conflict and reloads the version in force', async () => {
    let current = V1;
    routeGets(() => Promise.resolve({ data: current }));
    post.mockRejectedValue(apiError(409, 'CONFLICT', 'A concurrent GPA projection publication won the version; retry against the new version'));
    await showStudent();
    await screen.findByText(V1.content_address);
    fireEvent.click(screen.getByRole('button', { name: 'Recompute' }));
    expect(await screen.findByText('Version changed')).toBeTruthy();
    current = V2;
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(await screen.findByText(V2.content_address)).toBeTruthy();
    expect(screen.getByText('Supersedes projection p1')).toBeTruthy();
    expect(screen.queryByText('Version changed')).toBeNull();
  });
});
