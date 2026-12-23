import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ActionBar } from '@/components/shared/ActionBar';

describe('ActionBar', () => {
  it('wraps its children in an element carrying the className', () => {
    const { container } = render(<ActionBar className="form-actions"><button type="button">Save</button></ActionBar>);
    expect(container.querySelector('.form-actions')).toContainElement(screen.getByRole('button', { name: 'Save' }));
  });

  it('pins to the bottom layer (bottom 0, z-index 40) by default and not when sticky=false', () => {
    const { container, rerender } = render(<ActionBar className="bar"><span>x</span></ActionBar>);
    expect(container.querySelector('.bar')).toHaveStyle({ bottom: '0px', zIndex: '40' });
    rerender(<ActionBar className="bar" sticky={false}><span>x</span></ActionBar>);
    expect(container.querySelector('.bar')).not.toHaveStyle({ zIndex: '40' });
  });
});
