/**
 * Invalid-submit validation for the username sign-in form.
 *
 * Renders the REAL component, its zod schema, resolver wiring and UI
 * primitives; only data sources are stubbed. Submitting invalid input must
 * show the schema's field message and must not call the write.
 *
 * Regression: the locked `@hookform/resolvers` 4.x zodResolver rethrew Zod 4
 * errors, so handleSubmit rejected and no message rendered.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const loginWithUsernameOrEmail = vi.hoisted(() => vi.fn());
vi.mock('@/lib/auth/usernameAuth', () => ({ loginWithUsernameOrEmail }));

import { UsernameLoginForm } from '@/components/auth/UsernameLoginForm';

describe('UsernameLoginForm — empty submit', () => {
  it('shows both required-field messages and does not attempt sign-in', async () => {
    render(
      <MemoryRouter>
        <UsernameLoginForm />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect((await screen.findAllByText('Username or email required')).length).toBeGreaterThan(0);
    expect((await screen.findAllByText('Password required')).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(/Username or Email/).getAttribute('aria-invalid')).toBe('true');
    await waitFor(() => expect(loginWithUsernameOrEmail).not.toHaveBeenCalled());
  });
});

describe('UsernameLoginForm — filled submit', () => {
  it('sends the typed identifier and password to loginWithUsernameOrEmail', async () => {
    loginWithUsernameOrEmail.mockReset().mockResolvedValue({ success: false, error: 'Invalid username/email or password' });
    render(
      <MemoryRouter>
        <UsernameLoginForm />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText('Username or Email'), { target: { value: 'jane.doe' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'pw-123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('Invalid username/email or password')).toBeInTheDocument();
    expect(loginWithUsernameOrEmail).toHaveBeenCalledTimes(1);
    expect(loginWithUsernameOrEmail).toHaveBeenCalledWith('jane.doe', 'pw-123');
  });
});
