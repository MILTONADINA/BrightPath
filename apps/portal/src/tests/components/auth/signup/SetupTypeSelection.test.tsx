import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';

// Mock react-router-dom navigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

// Mock MUI icons
vi.mock('@mui/icons-material/Apartment', () => ({
  default: () => React.createElement('span', { 'data-testid': 'apartment-icon' }),
}));
vi.mock('@mui/icons-material/Business', () => ({
  default: () => React.createElement('span', { 'data-testid': 'business-icon' }),
}));

// Mock UI components
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) =>
    React.createElement('button', { onClick, ...props }, children),
}));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children, onClick, ...props }: any) =>
    React.createElement('div', { 'data-testid': 'card', onClick, ...props }, children),
  CardContent: ({ children, ...props }: any) =>
    React.createElement('div', { 'data-testid': 'card-content', ...props }, children),
}));

import { SetupTypeSelection } from '@/components/auth/signup/SetupTypeSelection';

const wrap = (ui: React.ReactElement) =>
  render(React.createElement(MemoryRouter, null, ui));

describe('SetupTypeSelection', () => {
  const mockOnSelectType = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('exposes both setup cards as focusable buttons selectable from the keyboard', () => {
    wrap(React.createElement(SetupTypeSelection, { onSelectType: mockOnSelectType }));
    const standalone = screen.getByRole('button', { name: /standalone school/i });
    const group = screen.getByRole('button', { name: /group of schools/i });
    expect(standalone).toHaveAttribute('tabindex', '0');
    expect(group).toHaveAttribute('tabindex', '0');
    fireEvent.keyDown(group, { key: 'Enter' });
    fireEvent.keyDown(standalone, { key: ' ' });
    expect(mockOnSelectType.mock.calls).toEqual([['group'], ['standalone']]);
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('renders the headline text', () => {
    wrap(React.createElement(SetupTypeSelection, { onSelectType: mockOnSelectType }));
    expect(screen.getByText(/choose how you want to set up your account/i)).toBeInTheDocument();
  });

  it('renders Standalone School option', () => {
    wrap(React.createElement(SetupTypeSelection, { onSelectType: mockOnSelectType }));
    expect(screen.getByText(/standalone school/i)).toBeInTheDocument();
  });

  it('renders Group of Schools option', () => {
    wrap(React.createElement(SetupTypeSelection, { onSelectType: mockOnSelectType }));
    expect(screen.getByText(/group of schools/i)).toBeInTheDocument();
  });

  it('calls onSelectType with "standalone" when standalone card is clicked', () => {
    wrap(React.createElement(SetupTypeSelection, { onSelectType: mockOnSelectType }));
    const cards = screen.getAllByTestId('card');
    fireEvent.click(cards[0]);
    expect(mockOnSelectType).toHaveBeenCalledWith('standalone');
  });

  it('calls onSelectType with "group" when group card is clicked', () => {
    wrap(React.createElement(SetupTypeSelection, { onSelectType: mockOnSelectType }));
    const cards = screen.getAllByTestId('card');
    fireEvent.click(cards[1]);
    expect(mockOnSelectType).toHaveBeenCalledWith('group');
  });

  it('renders sign in link', () => {
    wrap(React.createElement(SetupTypeSelection, { onSelectType: mockOnSelectType }));
    expect(screen.getByText(/already have an account/i)).toBeInTheDocument();
  });

  it('navigates to /auth when sign in link is clicked', () => {
    wrap(React.createElement(SetupTypeSelection, { onSelectType: mockOnSelectType }));
    const signInBtn = screen.getByText(/already have an account/i);
    fireEvent.click(signInBtn);
    expect(mockNavigate).toHaveBeenCalledWith('/auth');
  });

  it('renders standalone school description', () => {
    wrap(React.createElement(SetupTypeSelection, { onSelectType: mockOnSelectType }));
    expect(screen.getByText(/perfect for individual schools/i)).toBeInTheDocument();
  });

  it('renders group of schools description', () => {
    wrap(React.createElement(SetupTypeSelection, { onSelectType: mockOnSelectType }));
    expect(screen.getByText(/managing multiple schools/i)).toBeInTheDocument();
  });
});
