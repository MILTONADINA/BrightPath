import { expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GradeLifecycleWorkspace } from '@/components/grades/lifecycle-publication/GradeLifecycleWorkspace';
import { mountGuarded } from './guard-test-helper';
// FR-024: this user is admitted for publish.
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({ useIsOperationAdmitted: () => true }));
vi.mock('@/components/grades/lifecycle-publication/PublishedGradesTable', () => ({ PublishedGradesTable: () => <p>Published projection</p> }));
// The learner picker is proven by the routed test; here it only picks.
vi.mock('@/components/grades/lifecycle-publication/LearnerPicker', () => ({
  LearnerPicker: ({ onPick }: { onPick: (learnerId: string) => void }) => (
    <>
      <button type="button" onClick={() => onPick('11111111-1111-4111-8111-111111111111')}>Pick first learner</button>
      <button type="button" onClick={() => onPick('22222222-2222-4222-8222-222222222222')}>Pick second learner</button>
    </>
  ),
}));
vi.mock('@/components/grades/lifecycle-publication/GradeHistoryPanel', async () => {
  const { useState } = await import('react');
  const { useUnsavedDraft } = await import('@/components/unsaved-input/useUnsavedDraft');
  return { GradeHistoryPanel: ({ learnerId }: { learnerId: string }) => {
    const [value, setValue] = useState('');
    useUnsavedDraft(value);
    return <label>Draft for {learnerId}<input aria-label="History draft probe" value={value} onChange={(event) => setValue(event.target.value)} /></label>;
  } };
});
it('workspace tabs and learner replacement consult the registered child before unmounting it', async () => {
  mountGuarded(<QueryClientProvider client={new QueryClient()}><GradeLifecycleWorkspace assessmentId="assessment-1" appealStageEnabled={false} /></QueryClientProvider>);
  fireEvent.click(screen.getByRole('tab', { name: 'History' }));
  fireEvent.click(screen.getByRole('button', { name: 'Pick first learner' }));
  fireEvent.change(await screen.findByLabelText('History draft probe'), { target: { value: 'Unsaved child' } });
  for (const replacement of ['tab', 'learner']) {
    if (replacement === 'tab') fireEvent.click(screen.getByRole('tab', { name: 'Published' }));
    else fireEvent.click(screen.getByRole('button', { name: 'Pick second learner' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Stay on this page' })).not.toBeInTheDocument());
    expect(screen.getByLabelText('History draft probe')).toHaveValue('Unsaved child');
    expect(screen.getByText('Draft for 11111111-1111-4111-8111-111111111111')).toBeInTheDocument();
  }
});
