/**
 * Feature 09 FR-028: the composer shows the not-available state where a channel
 * cannot send, offers no channel or send action, and names both selects.
 */
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/hooks/useFeatureAccess', () => ({ useFeatureAccess: () => ({ checkAccess: () => ({ allowed: true }) }) }));

import { MessageComposer } from '@/components/communication/MessageComposer';

const STATE = /neither sms nor whatsapp can be sent from here/i;

afterEach(cleanup);

describe('MessageComposer not-available state', () => {
  it('says in the form that no channel can send', () => {
    render(<MessageComposer />);
    expect(screen.getByRole('alert')).toHaveTextContent(STATE);
  });

  it('offers no channel: each one is marked not available and cannot be chosen', async () => {
    const user = userEvent.setup();
    render(<MessageComposer />);
    await user.click(screen.getByRole('combobox', { name: /channel/i }));
    const options = screen.getAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual(['SMS (Not available)', 'WhatsApp (Not available)']);
    for (const option of options) expect(option).toHaveAttribute('aria-disabled', 'true');
  });

  it('keeps Send disabled for a filled draft', async () => {
    const user = userEvent.setup();
    render(<MessageComposer />);
    await user.type(screen.getByLabelText('Subject'), 'Notice');
    await user.type(screen.getByLabelText('Message'), 'Hello');
    expect(screen.getByRole('button', { name: /send message/i })).toBeDisabled();
  });

  it('names both selects and passes the accessibility check', async () => {
    const { container } = render(<MessageComposer />);
    expect(screen.getByRole('combobox', { name: /channel/i })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: /recipients/i })).toBeTruthy();
    expect((await axe(container)).violations).toEqual([]);
  });
});
