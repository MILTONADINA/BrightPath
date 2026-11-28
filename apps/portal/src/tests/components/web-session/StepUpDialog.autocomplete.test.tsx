/**
 * BP-BLUEPRINT-0145-R01-AC-001 (password-manager use): the step-up dialog
 * (Feature 42 FR-009) asks the signed-in user to re-enter their CURRENT
 * password. A password manager must offer the saved password there and must
 * not offer to generate a new one, so the field carries
 * `autocomplete="current-password"`, also after the reveal toggle, and the
 * dialog renders no `new-password` field at all. The typed value is what the
 * elevation ceremony receives.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const elevateBffSession = vi.hoisted(() => vi.fn());
vi.mock('@/lib/web-session/bff-elevation', () => ({ elevateBffSession }));

import { StepUpDialog } from '@/components/web-session/StepUpDialog';

function renderDialog(onElevated = vi.fn()) {
  render(
    <StepUpDialog
      open
      purpose="ROLE_GRANT"
      factors={[{ ref: 'factor-1', label: 'Phone' }]}
      onClose={vi.fn()}
      onElevated={onElevated}
    />,
  );
  const input = document.getElementById('step-up-password');
  expect(input, '#step-up-password is rendered').toBeInstanceOf(HTMLInputElement);
  return input as HTMLInputElement;
}

describe('StepUpDialog current-password field', () => {
  beforeEach(() => {
    elevateBffSession.mockReset();
  });

  it('marks the password field as the current password', () => {
    const input = renderDialog();
    expect(input.getAttribute('autocomplete')).toBe('current-password');
    expect(input.getAttribute('type')).toBe('password');
    expect(screen.getByLabelText(/current password/i)).toBe(input);
  });

  it('renders no field a password manager would treat as a new password', () => {
    renderDialog();
    expect(document.querySelectorAll('input[autocomplete="new-password"]')).toHaveLength(0);
  });

  it('keeps current-password when the password is revealed', () => {
    const input = renderDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input.getAttribute('type')).toBe('text');
    expect(input.getAttribute('autocomplete')).toBe('current-password');
  });

  it('sends the typed current password to the elevation ceremony', async () => {
    elevateBffSession.mockResolvedValue({ kind: 'elevated', purpose: 'ROLE_GRANT', expiresAt: '2026-11-27T17:00:00Z' });
    const onElevated = vi.fn();
    const input = renderDialog(onElevated);
    fireEvent.change(input, { target: { value: 'saved-p\u00e4ssword \u00df' } });
    fireEvent.change(document.getElementById('step-up-code') as HTMLInputElement, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    await waitFor(() => expect(onElevated).toHaveBeenCalledWith('2026-11-27T17:00:00Z'));
    expect(elevateBffSession).toHaveBeenCalledWith({
      purpose: 'ROLE_GRANT',
      password: 'saved-p\u00e4ssword \u00df',
      factorRef: 'factor-1',
      code: '123456',
    });
  });
});
