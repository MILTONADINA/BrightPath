import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { SkipLink } from '@/components/accessibility/SkipLink';

describe('SkipLink', () => {
  it('defaults to a "Skip to main content" link targeting #main-content', () => {
    render(<SkipLink />);
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute('href', '#main-content');
  });

  it('uses the given label and target id', () => {
    render(<SkipLink mainContentId="dashboard" label="Skip to dashboard" />);
    expect(screen.getByRole('link', { name: 'Skip to dashboard' })).toHaveAttribute('href', '#dashboard');
  });

  it('is visually hidden until focused and hidden again on blur', () => {
    render(<SkipLink />);
    const link = screen.getByRole('link', { name: 'Skip to main content' });
    expect(link).toHaveStyle({ opacity: '0' });
    fireEvent.focus(link);
    expect(link).toHaveStyle({ opacity: '1' });
    fireEvent.blur(link);
    expect(link).toHaveStyle({ opacity: '0' });
  });
});
