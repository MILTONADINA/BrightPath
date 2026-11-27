import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

import Contact from '@/pages/Contact';

const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

// LB-08 interim (OWNER-LEGAL-001): POST /contact answers 410, so the page must
// render no submit form and make no request.
describe('Contact (paused, LB-08 interim)', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<Contact />);
    expect(container).toBeTruthy();
  });

  it('shows a paused notice instead of a form', () => {
    const { container } = wrap(<Contact />);

    expect(screen.getByText('Contact form paused')).toBeTruthy();
    expect(container.querySelector('form')).toBeNull();
    expect(container.querySelector('input, textarea')).toBeNull();
  });

  it('shows the contact email as selectable mailto text', () => {
    wrap(<Contact />);

    const link = screen.getByRole('link', { name: 'miltonadina@gmail.com' });
    expect(link.getAttribute('href')).toBe('mailto:miltonadina@gmail.com');
  });
});
