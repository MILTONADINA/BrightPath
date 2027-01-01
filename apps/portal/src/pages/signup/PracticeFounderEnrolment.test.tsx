/** INV-AUTHZ-562: the founder is led to sign in and enrol a second factor. */
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import PracticePersonSignupPage from './PracticePersonSignupPage';
import { SignInMfaStep } from '@/components/auth-ceremonies/mfa/SignInMfaStep';
import { SIGN_IN_MFA_COPY } from '@/components/auth-ceremonies/mfa/SignInMfaStep.helpers';

afterEach(() => vi.unstubAllGlobals());

describe('INV-AUTHZ-562 founder second-factor path', () => {
  it('tells the founder to sign in and set up two-step sign-in, and links there', async () => {
    const reply = (body: object) =>
      new Response(JSON.stringify(body), {
        headers: { 'x-bp-csrf': 'a'.repeat(43) },
      });
    vi.stubGlobal(
      'fetch',
      vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(reply({ stage: 'school_details' }))
        .mockResolvedValueOnce(
          reply({ stage: 'open', trialEndsAt: '2027-01-21T12:00:00.000Z' }),
        ),
    );
    render(<PracticePersonSignupPage />);
    fireEvent.change(await screen.findByLabelText(/^School name/), {
      target: { value: 'Founders School' },
    });
    fireEvent.change(screen.getByLabelText(/^Country code/), {
      target: { value: 'ke' },
    });
    fireEvent.change(screen.getByLabelText(/^Expected students/), {
      target: { value: '80' },
    });
    fireEvent.change(screen.getByLabelText(/^Account password/), {
      target: { value: 'test-password-1!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Open school' }));
    expect(
      await screen.findByText(/needs two-step sign-in before you can use it/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Sign in and set up two-step sign-in' }),
    ).toHaveAttribute('href', '/auth');
    // P8-61: the offer needs that second factor, so the screen says where it is.
    expect(
      screen.getByText('After that, your trial and price are under School Plan in the menu.'),
    ).toBeInTheDocument();
  });

  it('the sign-in step of a founder with no factor is enrolment', async () => {
    render(
      <SignInMfaStep
        onElevated={vi.fn()}
        onCancel={vi.fn()}
        listFactors={() => Promise.resolve([])}
      />,
    );
    expect(
      await screen.findByText(SIGN_IN_MFA_COPY.noFactor),
    ).toBeInTheDocument();
  });
});
