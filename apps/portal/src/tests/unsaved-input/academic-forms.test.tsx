import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import AssessmentPolicyManager from '@/pages/academic/AssessmentPolicyManager';
import AssessmentDefinitionForm from '@/pages/academic/AssessmentDefinitionForm';
import { EnrolmentPolicyPanel } from '@/pages/academic/EnrolmentPolicyPanel';
import { leaveEditor, mountGuarded, unloadPrevented } from './guard-test-helper';
import { assignments, policies } from './academic-fixtures';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => 'school-1' }) }));

beforeEach(() => {
  api.get.mockReset().mockImplementation((path: string) => Promise.resolve({ data: {
    items: path.includes('assignments') ? assignments : policies,
    next_cursor: null,
  } }));
});

const families = [
  { name: 'assessment policy', element: <AssessmentPolicyManager />, field: 'Required weight total' },
  { name: 'assessment definition', element: <AssessmentDefinitionForm />, field: 'Component' },
  { name: 'enrolment policy', element: <EnrolmentPolicyPanel organizationId="school-1" />, field: 'Prerequisite kinds' },
];

for (const { name, element, field } of families) {
  describe(`${name} draft`, () => {
    function show() {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      return mountGuarded(<QueryClientProvider client={client}>{element}</QueryClientProvider>);
    }
    it('leaves clean input without a prompt', async () => {
      show();
      await screen.findByLabelText(field);
      expect(unloadPrevented()).toBe(false);
      leaveEditor();
      expect(screen.getByText('Destination')).toBeInTheDocument();
    });
    it('warns before dirty navigation and reload/close, then releases on undo', async () => {
      show();
      const input = await screen.findByLabelText(field);
      const initial = input.getAttribute('value') ?? '';
      fireEvent.change(input, { target: { value: 'DRAFT' } });
      expect(unloadPrevented()).toBe(true);
      leaveEditor();
      fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
      expect(input).toHaveValue('DRAFT');
      fireEvent.change(input, { target: { value: initial } });
      expect(unloadPrevented()).toBe(false);
    });
  });
}
