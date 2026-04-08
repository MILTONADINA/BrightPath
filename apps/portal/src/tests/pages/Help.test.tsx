/**
 * Tests for Help page
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
  };
});

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

vi.mock('@/components/help/HelpCenter', () => ({
  HelpCenter: () => <div data-testid="help-center">HelpCenter</div>,
}));

import HelpPage from '@/pages/Help';

describe('Help page', () => {
  const renderPage = () => render(<MemoryRouter><HelpPage /></MemoryRouter>);

  it('renders the HelpCenter component', () => {
    renderPage();
    expect(screen.getByTestId('help-center')).toBeInTheDocument();
  });

  it('renders Back to Home link', () => {
    renderPage();
    expect(screen.getByText('Back to Home')).toBeInTheDocument();
  });

  it('has a link back to the home page', () => {
    renderPage();
    const link = screen.getByText('Back to Home').closest('a');
    expect(link).toHaveAttribute('href', '/');
  });
});
