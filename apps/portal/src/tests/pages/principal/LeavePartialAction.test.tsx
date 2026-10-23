import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: React.ReactNode; open: boolean }) => open ? <div>{children}</div> : null,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) => (
    <label {...props}>{children}</label>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...props} />,
}));

import { LeavePartialAction } from '@/pages/principal/LeavePartialAction';

describe('LeavePartialAction', () => {
  it('needs a valid positive day count and a reason, and submits trimmed values', () => {
    const onPartial = vi.fn();
    render(<LeavePartialAction onPartial={onPartial} />);

    fireEvent.click(screen.getByText('Approve partially'));
    const confirm = screen.getByText('Confirm partial approval').closest('button')!;
    expect(confirm).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Cover only for two days' } });
    for (const bad of ['', 'abc', '0', '1.234', '-1']) {
      fireEvent.change(screen.getByLabelText('Days granted'), { target: { value: bad } });
      expect(confirm).toBeDisabled();
    }
    fireEvent.change(screen.getByLabelText('Days granted'), { target: { value: ' 2.5 ' } });
    expect(confirm).not.toBeDisabled();
    fireEvent.click(confirm);

    expect(onPartial).toHaveBeenCalledWith('2.5', 'Cover only for two days');
  });
});
