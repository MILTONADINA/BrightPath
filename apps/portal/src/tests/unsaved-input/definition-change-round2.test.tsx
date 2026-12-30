import { expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AssessmentDefinitionChangeDialog from '@/pages/academic/AssessmentDefinitionChangeDialog';
import type { AssessmentDefinitionVersion } from '@/pages/academic/assessment-definition-draft';
import { mountGuarded, unloadPrevented } from './guard-test-helper';
import { stayInDialog } from './dialog-round2-helper';
import { policies } from './academic-fixtures';
const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
const definition: AssessmentDefinitionVersion = {
  definition_id: 'definition-1', organization_id: 'school-1', period_id: 'period-1', subject_id: 'subject-1',
  cohort_id: 'cohort-1', component_key: 'exam', version: 1, supersedes_version: null, policy_version_id: 'policy-1',
  max_score: '100', unit: 'marks', weight: '50', assessment_date: '2026-01-01', responsible_actor_ids: ['person-1'],
};
it('change dialog keeps refused values, guards all leave channels, releases only the submitted receipt', async () => {
  api.get.mockResolvedValue({ data: { items: [{ actor_id: 'person-1', display_name: 'Test teacher' }] } });
  api.put.mockRejectedValueOnce(new Error('Refused')).mockResolvedValueOnce({ data: { ...definition, version: 2 } });
  const close = vi.fn(); const saved = vi.fn();
  mountGuarded(<QueryClientProvider client={new QueryClient()}><AssessmentDefinitionChangeDialog definition={definition}
    organizationId="school-1" policies={policies} known={[]} onClose={close} onSaved={saved} onReload={vi.fn()} /></QueryClientProvider>);
  expect(unloadPrevented()).toBe(false);
  fireEvent.change(screen.getByLabelText(/^Unit/), { target: { value: 'points' } });
  expect(unloadPrevented()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Review change' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save version 2' }));
  await screen.findByRole('alert');
  await stayInDialog();
  expect(screen.getByLabelText(/^Unit/)).toHaveValue('points');
  expect(close).not.toHaveBeenCalled(); expect(saved).not.toHaveBeenCalled();
  expect(unloadPrevented()).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Review change' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save version 2' }));
  await waitFor(() => expect(saved).toHaveBeenCalledWith('Saved as version 2. Version 1 stays readable.'));
  await waitFor(() => expect(unloadPrevented()).toBe(false));
});
