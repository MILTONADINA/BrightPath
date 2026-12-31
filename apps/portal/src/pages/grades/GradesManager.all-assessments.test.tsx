/**
 * J053, J054: every assessment can be reached from the grades screen, so a
 * published grade of any of them can be corrected or withdrawn.
 */
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { renderWithClient } from './scale/feature90TestUtils';

const rows = Array.from({ length: 31 }, (_, i) => ({
  id: `a-${i + 1}`,
  name: `Paper ${i + 1}`,
  type: 'exam',
  max_marks: 100,
  weight: 10,
  status: 'published',
}));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/hooks/useGrades', () => ({ useGrades: () => ({ data: rows, isLoading: false, error: null }) }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({ useIsOperationAdmitted: () => false }));

import GradesManager from './GradesManager';

const manage = (name: string) => screen.queryByRole('button', { name: `Manage publication for ${name}` });
const open = () => renderWithClient(<MemoryRouter><GradesManager /></MemoryRouter>);

describe('J053 J054 assessments on the grades screen', () => {
  it('reaches the 31st assessment on the next page', () => {
    open();
    expect(manage('Paper 31')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Go to next page' }));
    expect(manage('Paper 31')).not.toBeNull();
  });

  it('finds an assessment by name', () => {
    open();
    fireEvent.change(screen.getByLabelText('Find an assessment by name'), { target: { value: 'paper 31' } });
    expect(manage('Paper 31')).not.toBeNull();
    expect(manage('Paper 1')).toBeNull();
  });
});
