/**
 * BP-INSTITUTION-MODEL-SEMANTICS-001: the (unrouted) post-signup setup form
 * requires an institution level and sends it as p_institution_level, which
 * setupService forwards as InitializeOrgDto.institutionLevel.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

const { mockInitialize } = vi.hoisted(() => ({ mockInitialize: vi.fn() }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'admin@test.school', user_metadata: { full_name: 'Jane Admin' } }, refreshUserData: vi.fn() }),
}));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/hooks/useSetup', () => ({
  useInitializeTenant: () => ({ mutateAsync: (...args: unknown[]) => mockInitialize(...args) }),
}));

import PostSignupSetup from '@/pages/PostSignupSetup';

describe('PostSignupSetup level', () => {
  it('BP-INSTITUTION-MODEL-SEMANTICS-001 sends the selected level and refuses submission without one', async () => {
    mockInitialize.mockRejectedValue(new Error('stop after the request'));
    render(<PostSignupSetup />);
    fireEvent.change(screen.getByPlaceholderText('e.g. Springfield Academy'), { target: { value: 'Springfield Academy' } });

    // No level: the select's required input blocks the submission.
    fireEvent.click(screen.getByText('Complete Setup'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(mockInitialize).not.toHaveBeenCalled();

    fireEvent.mouseDown(screen.getByLabelText(/Institution level/));
    fireEvent.click(await screen.findByRole('option', { name: 'Secondary School / High School' }));
    fireEvent.click(screen.getByText('Complete Setup'));
    await waitFor(() => expect(mockInitialize).toHaveBeenCalledTimes(1));
    expect(mockInitialize.mock.calls[0][0]).toMatchObject({
      p_school_type: 'secondary',
      p_institution_level: 'secondary',
    });
  });
});
