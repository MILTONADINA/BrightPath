import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import type { ReactElement } from 'react';
import { UpgradeCTA } from '@/components/entitlements/UpgradeCTA';

function renderAt(ui: ReactElement) {
  return render(
    <MemoryRouter initialEntries={['/feature']}>
      <Routes>
        <Route path="/feature" element={ui} />
        <Route path="/settings/billing" element={<h1>Billing settings</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('UpgradeCTA', () => {
  it('names a known locked feature with its catalogue title and description', () => {
    renderAt(<UpgradeCTA featureKey="sms_messaging" />);
    expect(screen.getByText('SMS Messaging')).toBeInTheDocument();
    expect(screen.getByText('Send SMS notifications to parents and students')).toBeInTheDocument();
  });

  it('prefers caller-supplied title and description over the catalogue text', () => {
    renderAt(<UpgradeCTA featureKey="sso" title="Campus SSO" description="Sign in with your campus account" />);
    expect(screen.getByText('Campus SSO')).toBeInTheDocument();
    expect(screen.getByText('Sign in with your campus account')).toBeInTheDocument();
    expect(screen.queryByText('Single Sign-On')).toBeNull();
  });

  it('falls back to a generic premium-feature message for an unknown feature key', () => {
    renderAt(<UpgradeCTA featureKey="not_a_feature" />);
    expect(screen.getByText('Premium Feature')).toBeInTheDocument();
    expect(screen.getByText('This feature is available on higher tier plans')).toBeInTheDocument();
  });

  it('the Upgrade Your Plan button navigates to billing settings', () => {
    renderAt(<UpgradeCTA featureKey="attendance" />);
    expect(screen.queryByRole('heading', { name: 'Billing settings' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Upgrade Your Plan' }));
    expect(screen.getByRole('heading', { name: 'Billing settings' })).toBeInTheDocument();
    expect(screen.queryByText('Attendance Tracking')).toBeNull();
  });
});
