import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import GradesManager from '@/pages/grades/GradesManager';
import { GPA_RULE_ELEMENTS, GPA_RULE_VALUES } from '@/lib/api/transcript-gpa-config';
import { leaveEditor, mountGuarded, unloadPrevented } from './guard-test-helper';
const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useGrades', () => ({ useGrades: () => ({ data: [], isLoading: false, error: null }) }));
vi.mock('@/pages/grades/gpa/GpaProjectionViewer', () => ({ GpaProjectionViewer: () => null }));
// The editors are under test, so their writes are on (the screen keeps them off: FR-025).
vi.mock('@/pages/grades/grade-screen-offers', () => ({ GRADE_CONFIG_WRITES_OFFERED: true, GRADE_MODERATION_OFFERED: true }));
// The published-grades tab (FR-019) is not under test here: not admitted.
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({ useIsOperationAdmitted: () => false }));
const scale = { version_no: 1, spec: { input_unit: 'marks', resolution_places: 0, domain_min: '0', domain_max: '100', rounding: null,
  bands: [{ label: 'All', lower: '0', upper: '100', lower_inclusive: true, upper_inclusive: true, points: '1' }] } };
const rule = { version_no: 1, treatments: Object.fromEntries(GPA_RULE_ELEMENTS.map((element) => [element, GPA_RULE_VALUES[element][0]])) };
beforeEach(() => {
  api.get.mockReset().mockImplementation((url: string) => Promise.resolve({ data: url.includes('scale') ? scale : rule }));
  api.post.mockReset().mockRejectedValueOnce(new Error('Refused')).mockResolvedValueOnce({ data: { version_no: 2 } });
});
for (const family of ['scale', 'gpa']) {
  it(`${family}: refusal keeps input, template and tab replacement wait, receipt releases`, async () => {
    mountGuarded(<QueryClientProvider client={new QueryClient()}><GradesManager /></QueryClientProvider>);
    fireEvent.click(screen.getByRole('tab', { name: family === 'scale' ? 'Grading scale' : 'GPA rule and projections' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Start from this version' }));
    expect(unloadPrevented()).toBe(true);
    const submit = () => fireEvent.click(screen.getByRole('button', { name: family === 'scale' ? 'Activate scale version' : 'Activate GPA rule version' }));
    submit();
    await screen.findByRole('button', { name: /Retry|Try again/ });
    fireEvent.click(screen.getByRole('button', { name: 'Start from this version' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Stay on this page' })).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('tab', { name: 'Assessments' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Stay on this page' })).not.toBeInTheDocument());
    expect(screen.getByRole('tab', { name: family === 'scale' ? 'Grading scale' : 'GPA rule and projections' })).toHaveAttribute('aria-selected', 'true');
    if (family === 'scale') expect(screen.getByLabelText(/^Input unit/)).toHaveValue('marks');
    else expect(screen.getByRole('radio', { name: 'Published results only' })).toBeChecked();
    leaveEditor(); fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Stay on this page' })).not.toBeInTheDocument());
    expect(unloadPrevented()).toBe(true);
    submit();
    await screen.findByText(family === 'scale' ? 'Scale version 2 activated.' : 'GPA rule version 2 activated.');
    expect(api.post.mock.calls[1]).toEqual(api.post.mock.calls[0]);
    await waitFor(() => expect(unloadPrevented()).toBe(false));
    fireEvent.click(screen.getByRole('tab', { name: 'Assessments' }));
    expect(screen.getByText('No grades')).toBeInTheDocument();
  });
}
