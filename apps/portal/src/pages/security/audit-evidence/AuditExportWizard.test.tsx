import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuditExportWizard } from './AuditExportWizard';
import { AUDIT_EVIDENCE_COPY } from './audit-evidence-copy';

const api = vi.hoisted(() => ({
  createAuditExport: vi.fn(),
  newAuditIntentId: vi.fn(() => 'intent-1'),
}));

vi.mock('@/lib/api/auditEvidence', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/auditEvidence')>()),
  createAuditExport: api.createAuditExport,
  newAuditIntentId: api.newAuditIntentId,
}));

const E = AUDIT_EVIDENCE_COPY.exports;

function next() {
  fireEvent.click(screen.getByRole('button', { name: E.next }));
}

/** The value the confirm step's description list shows under `label`. */
function confirmRow(label: string): string | null {
  const term = screen
    .getAllByText(`${label}:`)
    .find((node) => node.tagName === 'DT' && node.closest('dl'));
  expect(term).toBeTruthy();
  const value = term?.nextElementSibling;
  expect(value?.tagName).toBe('DD');
  return value?.textContent ?? null;
}

/** Walks the wizard from Purpose to the Disclosure warning step. */
function reachWarningStep() {
  render(<AuditExportWizard online operator={false} />);
  fireEvent.mouseDown(screen.getByRole('combobox', { name: new RegExp(E.purpose) }));
  fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'Legal hold' }));
  fireEvent.change(screen.getByRole('textbox', { name: new RegExp(E.purposeReference) }), {
    target: { value: 'CASE-7' },
  });
  next();
  fireEvent.change(screen.getByLabelText(new RegExp(`^${E.windowStart}`)), {
    target: { value: '2026-01-01T08:00' },
  });
  fireEvent.change(screen.getByLabelText(new RegExp(`^${E.windowEnd}`)), {
    target: { value: '2026-02-01T08:00' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: new RegExp(E.recipient) }), {
    target: { value: 'External auditor' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: new RegExp(E.destination) }), {
    target: { value: 'Encrypted share' },
  });
  next();
  next();
}

describe('Feature 78 FR-005 (BP-AUDIT-EXPORT-001) portal export wizard: accessible irreversible-disclosure warning', () => {
  beforeEach(() => {
    api.createAuditExport.mockReset();
  });

  it('FR-005 shows the irreversible-disclosure warning as a note, moves focus to its step heading and links the acknowledgement to it', () => {
    reachWarningStep();
    const heading = screen.getByRole('heading', { name: E.steps[3] });
    expect(document.activeElement).toBe(heading);
    const warning = screen.getByRole('note');
    expect(warning.textContent).toContain('Once delivered, copies cannot be recalled.');
    expect(warning.textContent).toContain('the whole organisation');
    const ack = screen.getByRole('checkbox', { name: E.acknowledge });
    expect(ack.getAttribute('aria-describedby')).toBe(warning.id);
    expect(warning.id).not.toBe('');
  });

  it('FR-005 cannot proceed past the warning without the explicit acknowledgement', () => {
    reachWarningStep();
    const nextButton = screen.getByRole('button', { name: E.next }) as HTMLButtonElement;
    expect(nextButton.disabled).toBe(true);
    fireEvent.click(nextButton);
    expect(screen.getByRole('heading', { name: E.steps[3] })).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: E.acknowledge }));
    expect(nextButton.disabled).toBe(false);
    next();
    expect(screen.getByRole('heading', { name: E.steps[4] })).toBeTruthy();
  });

  it('FR-005 the acknowledgement is keyboard-operable: a focusable native checkbox toggled by Space', async () => {
    const user = userEvent.setup();
    reachWarningStep();
    const ack = screen.getByRole('checkbox', { name: E.acknowledge }) as HTMLInputElement;
    const nextButton = screen.getByRole('button', { name: E.next }) as HTMLButtonElement;
    expect(ack.tagName).toBe('INPUT');
    ack.focus();
    expect(document.activeElement).toBe(ack);
    // A real Space press (keydown, keyup and the activation it causes), no click.
    await user.keyboard(' ');
    expect(ack.checked).toBe(true);
    expect(nextButton.disabled).toBe(false);
    await user.keyboard(' ');
    expect(ack.checked).toBe(false);
    expect(nextButton.disabled).toBe(true);
  });

  it('FR-005 a scope change after acknowledging clears the acknowledgement, so Create export needs a fresh one', () => {
    reachWarningStep();
    fireEvent.click(screen.getByRole('checkbox', { name: E.acknowledge }));
    fireEvent.click(screen.getByRole('button', { name: E.back }));
    fireEvent.click(screen.getByRole('button', { name: E.back }));
    fireEvent.change(screen.getByRole('textbox', { name: new RegExp(E.recipient) }), {
      target: { value: 'Another recipient' },
    });
    next();
    next();
    expect(
      (screen.getByRole('checkbox', { name: E.acknowledge }) as HTMLInputElement).checked
    ).toBe(false);
    expect((screen.getByRole('button', { name: E.next }) as HTMLButtonElement).disabled).toBe(true);
    expect(api.createAuditExport).not.toHaveBeenCalled();
  });

  it('FR-005 the created request carries the acknowledgement only after it was given', async () => {
    api.createAuditExport.mockResolvedValue(new Promise(() => undefined));
    reachWarningStep();
    fireEvent.click(screen.getByRole('checkbox', { name: E.acknowledge }));
    next();
    // FR-005 recipient and destination confirmation: the confirm step shows
    // both entered values, each under its own label, before Create export.
    expect(screen.getByRole('heading', { name: E.steps[4] })).toBeTruthy();
    expect(confirmRow(E.recipient)).toBe('External auditor');
    expect(confirmRow(E.destination)).toBe('Encrypted share');
    expect(api.createAuditExport).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: E.confirm }));
    await waitFor(() => expect(api.createAuditExport).toHaveBeenCalledTimes(1));
    expect(api.createAuditExport.mock.calls[0][0]).toMatchObject({
      purpose: 'LEGAL_HOLD',
      recipient: 'External auditor',
      destination: 'Encrypted share',
      irreversible_disclosure_acknowledged: true,
    });
  });
});
