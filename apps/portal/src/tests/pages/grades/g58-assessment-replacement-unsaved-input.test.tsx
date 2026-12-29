import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
// No current school: the assigned-assessment picker is absent; these cases use the typed id.
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => null }),
}));
import GradeEntry from '@/pages/grades/GradeEntry';
import { renderWithLeaveProbe } from '@/tests/components/unsaved-input/guarded-screen-harness';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
// The teacher's own list (FR-022) is proven by its route test; here it only
// chooses the assessment the entry under test then opens.
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({ useIsOperationAdmitted: () => true }));
vi.mock('@/components/grades/lifecycle-entry/DraftAssessmentList', () => ({
  DraftAssessmentList: ({ onOpen }: { onOpen: (chosen: object) => void }) => (
    <>
      <button type="button" onClick={() => onOpen({ id: '11111111-1111-4111-8111-111111111111', name: 'Assessment A', subject_name: '', class_name: '', max_value: null })}>Open A</button>
      <button type="button" onClick={() => onOpen({ id: '33333333-3333-4333-8333-333333333333', name: 'Assessment B', subject_name: '', class_name: '', max_value: null })}>Open B</button>
    </>
  ),
}));
const A = '11111111-1111-4111-8111-111111111111';
const B = '33333333-3333-4333-8333-333333333333';
const L = '22222222-2222-4222-8222-222222222222';
const score = () => screen.getByLabelText('Score for Ama Mensah');
function open(id: string) {
  fireEvent.click(screen.getByRole('button', { name: id === A ? 'Open A' : 'Open B' }));
}
async function mount() {
  renderWithLeaveProbe(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <GradeEntry />
    </QueryClientProvider>
  );
  open(A);
  await screen.findByLabelText('Score for Ama Mensah');
}
describe('G5.8 assessment replacement before keyed grade entry unmounts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation(async (url: string) => ({
      data: url.includes('/cohort')
        ? {
            assessment_id: url.includes(A) ? A : B,
            max_value: '50',
            learners: [{ learner_id: L, label: 'Ama Mensah' }],
            latest_versions: [],
            truncated: false,
          }
        : { id: url.includes(A) ? A : B, name: url.includes(A) ? 'Assessment A' : 'Assessment B' },
    }));
  });
  it('Stay retains the old score without fetching B; confirmed discard replaces the editor', async () => {
    await mount();
    fireEvent.change(score(), { target: { value: '42' } });
    open(B);
    expect(await screen.findByRole('dialog', { name: 'Leave this page?' })).toBeInTheDocument();
    expect(api.get.mock.calls.some(([url]) => String(url).includes(B))).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(score()).toHaveValue('42');
    expect(screen.getByRole('heading', { name: 'Assessment A' })).toBeInTheDocument();
    open(B);
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
    await screen.findByRole('heading', { name: 'Assessment B' });
    expect(await screen.findByLabelText('Score for Ama Mensah')).toHaveValue('');
    expect(api.put).not.toHaveBeenCalled();
  });
  it('opening the current assessment leaves the mounted dirty editor intact without a warning', async () => {
    await mount();
    fireEvent.change(score(), { target: { value: '42' } });
    open(A);
    expect(score()).toHaveValue('42');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('a clean editor can change assessment without a discard warning', async () => {
    await mount();
    open(B);
    await screen.findByRole('heading', { name: 'Assessment B' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
