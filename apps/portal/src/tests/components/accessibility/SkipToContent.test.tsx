import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { SkipToContent } from '@/components/accessibility/SkipToContent';

describe('SkipToContent', () => {
  it('renders a "Skip to main content" link to #main-content by default', () => {
    render(<SkipToContent />);
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute('href', '#main-content');
  });

  it('uses the given label and target, and moves focus to the target on click', () => {
    const target = document.createElement('main');
    target.id = 'page-body';
    target.tabIndex = -1;
    target.scrollIntoView = vi.fn();
    document.body.appendChild(target);

    render(<SkipToContent targetId="page-body" label="Skip to page" />);
    const link = screen.getByRole('link', { name: 'Skip to page' });
    expect(link).toHaveAttribute('href', '#page-body');
    fireEvent.click(link);
    expect(document.activeElement).toBe(target);
    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
    target.remove();
  });
});
