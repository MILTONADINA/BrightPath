import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';

const st = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('sonner', () => ({ toast: { success: st.success, error: st.error } }));

import { WebhookTestingPanel } from '@/components/owner/billing/WebhookTestingPanel';

function payloadBox(): HTMLTextAreaElement {
  const box = screen.getAllByRole('textbox').find((el): el is HTMLTextAreaElement => el instanceof HTMLTextAreaElement);
  if (!box) throw new Error('payload textarea not found');
  return box;
}

beforeEach(() => {
  st.success.mockReset();
  st.error.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('WebhookTestingPanel', () => {
  it('starts on M-Pesa with the M-Pesa sample payload', () => {
    render(<WebhookTestingPanel />);
    expect(screen.getByText('Webhook Testing')).toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveTextContent('M-Pesa STK Push');
    const payload: unknown = JSON.parse(payloadBox().value);
    expect(payload).toMatchObject({ TransID: 'RKJ12345KL', TransAmount: '5000.00', BillRefNumber: 'INV-2025-001' });
  });

  it('switching provider to Stripe replaces the payload with the Stripe sample', async () => {
    render(<WebhookTestingPanel />);
    fireEvent.mouseDown(screen.getByRole('combobox'));
    fireEvent.click(await screen.findByRole('option', { name: 'Stripe Invoice' }));
    const payload: unknown = JSON.parse(payloadBox().value);
    expect(payload).toMatchObject({ id: 'evt_test_123', type: 'invoice.payment_succeeded' });
  });

  it('a valid payload shows Testing... then the simulated pass result and success toast', async () => {
    vi.useFakeTimers();
    render(<WebhookTestingPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Test Webhook' }));
    expect(screen.getByRole('button', { name: 'Testing...' })).toBeDisabled();
    expect(st.success).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(screen.getByText('Test Passed')).toBeInTheDocument();
    expect(screen.getByText('1.2s')).toBeInTheDocument();
    expect(screen.getByText('Invoice updated:').nextElementSibling).toHaveTextContent('Yes');
    expect(screen.getByText('Payment recorded:').nextElementSibling).toHaveTextContent('Yes');
    expect(screen.getByText('Receipt generated:').nextElementSibling).toHaveTextContent('Yes');
    expect(st.success).toHaveBeenCalledWith('Webhook test successful');
    expect(screen.getByRole('button', { name: 'Test Webhook' })).toBeEnabled();
  });

  it('invalid JSON shows Test Failed with the parse error and an error toast', async () => {
    render(<WebhookTestingPanel />);
    fireEvent.change(payloadBox(), { target: { value: '{not json' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Test Webhook' }));
    });
    expect(await screen.findByText('Test Failed')).toBeInTheDocument();
    expect(screen.getByText('Error:').nextElementSibling?.textContent).toMatch(/JSON/);
    expect(screen.queryByText('Test Passed')).toBeNull();
    expect(st.error).toHaveBeenCalledWith('Webhook test failed');
    expect(st.success).not.toHaveBeenCalled();
  });

  it('lists the three static recent webhook events', () => {
    render(<WebhookTestingPanel />);
    expect(screen.getByText('M-Pesa Payment - RKJ12341KL')).toBeInTheDocument();
    expect(screen.getByText('M-Pesa Payment - RKJ22342KL')).toBeInTheDocument();
    expect(screen.getByText('M-Pesa Payment - RKJ32343KL')).toBeInTheDocument();
  });
});
