import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { BulkOperationsTabs } from '@/pages/platform/BulkOperationsTabs';

type Props = ComponentProps<typeof BulkOperationsTabs>;

const handlers = {
  onEmailSubjectChange: vi.fn<(v: string) => void>(),
  onEmailBodyChange: vi.fn<(v: string) => void>(),
  onTargetPlanChange: vi.fn<(v: string) => void>(),
  onSelectedFeatureChange: vi.fn<(v: string) => void>(),
  onSendEmail: vi.fn<() => void>(),
  onUpgradePlan: vi.fn<() => void>(),
  onRolloutFeature: vi.fn<() => void>(),
};

function renderTabs(overrides: Partial<Props> = {}) {
  const props: Props = {
    selectedCount: 3,
    emailSubject: '',
    emailBody: '',
    targetPlan: '',
    selectedFeature: '',
    isSendingEmail: false,
    isUpgrading: false,
    isRollingOut: false,
    ...handlers,
    ...overrides,
  };
  return render(<BulkOperationsTabs {...props} />);
}

beforeEach(() => {
  Object.values(handlers).forEach((fn) => fn.mockReset());
});

describe('BulkOperationsTabs', () => {
  it('opens on the Mass Email panel with all three operation tabs available', () => {
    renderTabs();
    expect(screen.getByRole('tab', { name: /mass email/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /plan upgrade/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /feature rollout/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Email subject')).toBeInTheDocument();
    expect(screen.getByText('This will send an email to all admin users of the 3 selected tenant(s).')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /upgrade 3 tenant/i })).toBeNull();
  });

  it('forwards typed subject and body to their change handlers', () => {
    renderTabs();
    fireEvent.change(screen.getByPlaceholderText('Email subject'), { target: { value: 'Term dates' } });
    fireEvent.change(screen.getByPlaceholderText('Email content...'), { target: { value: 'School opens Monday' } });
    expect(handlers.onEmailSubjectChange).toHaveBeenCalledWith('Term dates');
    expect(handlers.onEmailBodyChange).toHaveBeenCalledWith('School opens Monday');
  });

  it('keeps Send disabled until tenants, subject and body are all present', () => {
    renderTabs({ emailSubject: 'Subject only' });
    expect(screen.getByRole('button', { name: /send to 3 tenant/i })).toBeDisabled();
  });

  it('keeps Send disabled when no tenant is selected even with a full email', () => {
    renderTabs({ selectedCount: 0, emailSubject: 'S', emailBody: 'B' });
    expect(screen.getByRole('button', { name: /send to 0 tenant/i })).toBeDisabled();
  });

  it('keeps Send disabled while an email is already sending', () => {
    renderTabs({ emailSubject: 'S', emailBody: 'B', isSendingEmail: true });
    expect(screen.getByRole('button', { name: /send to 3 tenant/i })).toBeDisabled();
  });

  it('sends exactly once when the email is complete', () => {
    renderTabs({ emailSubject: 'S', emailBody: 'B' });
    const send = screen.getByRole('button', { name: /send to 3 tenant/i });
    expect(send).toBeEnabled();
    fireEvent.click(send);
    expect(handlers.onSendEmail).toHaveBeenCalledTimes(1);
    expect(handlers.onUpgradePlan).not.toHaveBeenCalled();
    expect(handlers.onRolloutFeature).not.toHaveBeenCalled();
  });

  it('plan upgrade: forwards the chosen plan and upgrades only once a plan is set', async () => {
    const { rerender } = renderTabs();
    fireEvent.click(screen.getByRole('tab', { name: /plan upgrade/i }));
    expect(screen.getByRole('button', { name: /upgrade 3 tenant/i })).toBeDisabled();
    expect(screen.getByText(/This will upgrade 3 tenant\(s\) to the selected plan\./)).toBeInTheDocument();

    fireEvent.mouseDown(screen.getByRole('combobox'));
    fireEvent.click(await screen.findByRole('option', { name: 'Enterprise' }));
    expect(handlers.onTargetPlanChange).toHaveBeenCalledWith('enterprise');

    rerender(
      <BulkOperationsTabs
        selectedCount={3}
        emailSubject=""
        emailBody=""
        targetPlan="enterprise"
        selectedFeature=""
        isSendingEmail={false}
        isUpgrading={false}
        isRollingOut={false}
        {...handlers}
      />,
    );
    expect(screen.getByText(/This will upgrade 3 tenant\(s\) to the enterprise plan\./)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /upgrade 3 tenant/i }));
    expect(handlers.onUpgradePlan).toHaveBeenCalledTimes(1);
  });

  it('feature rollout: forwards the chosen feature and enables only once a feature is set', async () => {
    const { rerender } = renderTabs();
    fireEvent.click(screen.getByRole('tab', { name: /feature rollout/i }));
    expect(screen.getByRole('button', { name: /enable for 3 tenant/i })).toBeDisabled();

    fireEvent.mouseDown(screen.getByRole('combobox'));
    fireEvent.click(await screen.findByRole('option', { name: 'SMS Notifications' }));
    expect(handlers.onSelectedFeatureChange).toHaveBeenCalledWith('sms_notifications');

    rerender(
      <BulkOperationsTabs
        selectedCount={3}
        emailSubject=""
        emailBody=""
        targetPlan=""
        selectedFeature="sms_notifications"
        isSendingEmail={false}
        isUpgrading={false}
        isRollingOut={false}
        {...handlers}
      />,
    );
    expect(screen.getByText('This will enable the sms notifications feature for 3 tenant(s).')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /enable for 3 tenant/i }));
    expect(handlers.onRolloutFeature).toHaveBeenCalledTimes(1);
  });

  it('keeps Upgrade and Enable disabled while their operation is in flight', () => {
    renderTabs({ targetPlan: 'basic', selectedFeature: 'api_access', isUpgrading: true, isRollingOut: true });
    fireEvent.click(screen.getByRole('tab', { name: /plan upgrade/i }));
    expect(screen.getByRole('button', { name: /upgrade 3 tenant/i })).toBeDisabled();
    fireEvent.click(screen.getByRole('tab', { name: /feature rollout/i }));
    expect(screen.getByRole('button', { name: /enable for 3 tenant/i })).toBeDisabled();
  });
});
