import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { EXAM_SECTIONS } from '../ExamsNavTabs.helpers';
import ExamAccommodations from '../ExamAccommodations';
import { grantHomeRoute, routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'person' } }) }));
describe('AC1 exam accommodations', () => {
  it.each([true, false])(
    'picks the registration and submits exact fields: draft %s',
    async (drafting) => {
      expect(EXAM_SECTIONS.some((s) => s.path === '/tertiary/exams/accommodations')).toBe(true);
      const projection = {
        status: 'ready' as const,
        admitted: new Set(['tertiary.exam_accommodation.list']),
        fetchedAtMs: Date.now(),
      };
      expect(grantHomeRoute(projection)).toBe('/tertiary/exams/accommodations');
      expect(routeAdmittedByGrant('/tertiary/exams/accommodations', projection)).toBe(true);
      const root = '/tertiary/exam-accommodations';
      api.get
        .mockResolvedValueOnce({
          data: {
            data: [{ id: 'reg', label: 'Amina • Term 1', canDraft: drafting, canApprove: !drafting }],
          },
        })
        .mockResolvedValueOnce({
          data: drafting ? {} : { request_id: 'draft', reason: 'private basis' },
        })
        .mockResolvedValue({ data: { data: [] } });
      api.post.mockResolvedValue({ data: {} });
      render(
        <MemoryRouter>
          <ExamAccommodations />
        </MemoryRouter>
      );
      fireEvent.click(await screen.findByText('Amina • Term 1'));
      expect(api.get).toHaveBeenCalledWith(root);
      expect(api.get).toHaveBeenCalledWith(`${root}/reg`);
      if (drafting) {
        fireEvent.change(await screen.findByLabelText('Private reason'), {
          target: { value: 'private basis' },
        });
        fireEvent.click(screen.getByText('Submit draft'));
      } else {
        await screen.findByText('private basis');
        fireEvent.click(screen.getByLabelText('Scribe'));
        fireEvent.click(screen.getByText('Approve adjustments'));
      }
      await waitFor(() =>
        expect(api.post).toHaveBeenCalledWith(
          `${root}/reg/${drafting ? 'draft' : 'approve'}`,
          drafting
            ? { reason: 'private basis', intent_id: expect.any(String) }
            : { request_id: 'draft', operational_adjustments: ['scribe'] }
        )
      );
      await waitFor(() => expect(screen.queryByText('private basis')).toBeNull());
    }
  );
});
