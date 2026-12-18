import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { NavBar, NavBarGlass } from '@/components/shared/NavBar';

describe('NavBar', () => {
  it('renders its children inside a navigation landmark carrying the className', () => {
    render(<NavBar className="top-nav"><a href="/home">Home</a></NavBar>);
    const nav = screen.getByRole('navigation');
    expect(nav).toHaveClass('top-nav');
    expect(nav).toContainElement(screen.getByRole('link', { name: 'Home' }));
  });

  it('adds a shadow only when scrolled', () => {
    const { rerender } = render(<NavBar>content</NavBar>);
    expect(getComputedStyle(screen.getByRole('navigation')).boxShadow).toBe('');
    rerender(<NavBar scrolled>content</NavBar>);
    expect(getComputedStyle(screen.getByRole('navigation')).boxShadow).not.toBe('');
  });

  it('NavBarGlass is the same component as NavBar', () => {
    expect(NavBarGlass).toBe(NavBar);
    render(<NavBarGlass><span>content</span></NavBarGlass>);
    expect(screen.getByRole('navigation')).toHaveTextContent('content');
  });
});
