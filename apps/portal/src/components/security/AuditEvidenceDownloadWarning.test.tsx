import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AuditEvidenceDownloadWarning } from './AuditEvidenceDownloadWarning';
import { EXPORT_IRREVERSIBILITY_TEXT } from '@/components/exports/ExportIrreversibilityNotice';

/**
 * FR-005 portal warning: the stated purpose and the irreversible-disclosure
 * boundary are shown before a download; Download stays disabled until the
 * acknowledgement is ticked; Cancel never confirms.
 */
function renderDialog(onConfirm = vi.fn(), onCancel = vi.fn()) {
  render(
    <AuditEvidenceDownloadWarning
      open
      purpose="LEGAL_HOLD"
      scopeLabel="Whole school tenant"
      onConfirm={onConfirm}
      onCancel={onCancel}
    />,
  );
  return { onConfirm, onCancel };
}

describe('AuditEvidenceDownloadWarning (FR-005 warning before download)', () => {
  it('states the purpose, the scope and the irreversible-disclosure boundary', () => {
    renderDialog();
    expect(screen.getByText('Purpose: Legal hold')).toBeTruthy();
    expect(screen.getByText('Scope: Whole school tenant')).toBeTruthy();
    expect(screen.getByText(EXPORT_IRREVERSIBILITY_TEXT)).toBeTruthy();
  });

  it('keeps Download disabled until the acknowledgement is ticked', () => {
    const { onConfirm } = renderDialog();
    const download = screen.getByRole('button', { name: 'Download' });
    expect((download as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(download);
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('checkbox'));
    expect((download as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(download);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('Cancel closes without confirming', () => {
    const { onConfirm, onCancel } = renderDialog();
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('labels an unrecognised purpose as unrecognised rather than guessing one', () => {
    render(
      <AuditEvidenceDownloadWarning
        open
        purpose="SOMETHING_ELSE"
        scopeLabel="Whole school tenant"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );
    expect(screen.getByText('Purpose: Unrecognised purpose')).toBeTruthy();
  });
});
