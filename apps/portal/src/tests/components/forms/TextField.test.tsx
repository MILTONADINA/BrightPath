import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { TextField } from '@/components/forms/TextField';

describe('TextField', () => {
  it('labels the input, shows a required asterisk and starts valid', () => {
    render(<TextField id="email" label="Email" required />);
    const input = screen.getByLabelText(/Email/);
    expect(input).toHaveAttribute('id', 'email');
    expect(screen.getByText('*')).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'false');
  });

  it('links a hint through aria-describedby when there is no error', () => {
    render(<TextField id="phone" label="Phone" hint="Include the country code" />);
    const input = screen.getByLabelText('Phone');
    expect(input).toHaveAttribute('aria-describedby', 'phone-hint');
    expect(screen.getByText('Include the country code')).toHaveAttribute('id', 'phone-hint');
  });

  it('announces an error as an alert, marks the input invalid and hides the hint', () => {
    render(<TextField id="phone" label="Phone" hint="Include the country code" error="Phone is required" />);
    const input = screen.getByLabelText('Phone');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-describedby', 'phone-error');
    expect(screen.getByRole('alert')).toHaveTextContent('Phone is required');
    expect(screen.queryByText('Include the country code')).not.toBeInTheDocument();
  });

  it('exposes required to assistive technology, not only as a visual asterisk', () => {
    const { rerender } = render(<TextField id="email" label="Email" required />);
    expect(screen.getByLabelText(/Email/)).toHaveAttribute('aria-required', 'true');
    rerender(<TextField id="email" label="Email" />);
    expect(screen.getByLabelText(/Email/)).not.toHaveAttribute('aria-required', 'true');
  });
});
