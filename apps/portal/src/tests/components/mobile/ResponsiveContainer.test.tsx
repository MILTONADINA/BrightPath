import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ResponsiveContainer } from '@/components/mobile/ResponsiveContainer';

describe('ResponsiveContainer', () => {
  it('renders children in a full-width, centred, 80rem-capped wrapper carrying the className', () => {
    const { container } = render(<ResponsiveContainer className="page"><span>content</span></ResponsiveContainer>);
    const wrapper = container.querySelector('.page');
    expect(wrapper).toContainElement(screen.getByText('content'));
    expect(wrapper).toHaveStyle({ width: '100%', maxWidth: '80rem', marginLeft: 'auto', marginRight: 'auto' });
  });
});
