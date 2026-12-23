import { describe, it, expect } from 'vitest';
import { createRef } from 'react';
import { render, screen } from '@testing-library/react';

import { Label } from '@/components/ui/label';

describe('Label', () => {
  it('renders a label element that names the input it is bound to via htmlFor', () => {
    render(
      <>
        <Label htmlFor="email">Email address</Label>
        <input id="email" />
      </>,
    );
    const label = screen.getByText('Email address');
    expect(label.tagName).toBe('LABEL');
    expect(label).toHaveAttribute('for', 'email');
    expect(screen.getByLabelText('Email address')).toHaveAttribute('id', 'email');
  });

  it('applies className and forwards its ref to the label element', () => {
    const ref = createRef<HTMLLabelElement>();
    render(<Label ref={ref} className="field-label">Name</Label>);
    expect(ref.current).toBe(screen.getByText('Name'));
    expect(ref.current).toHaveClass('field-label');
  });

  it('marks itself disabled with the Mui-disabled state class when disabled', () => {
    render(<Label disabled>Locked</Label>);
    expect(screen.getByText('Locked')).toHaveClass('Mui-disabled');
  });
});
