import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement> & { 'aria-label'?: string }) => (
    <input data-testid={`input-${props.type || 'text'}`} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) => (
    <label htmlFor={htmlFor} data-testid="label">{children}</label>
  ),
}));

import { ColorPickerField } from '@/components/onboarding/steps/ColorPickerField';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  id: 'primaryColor',
  label: 'Primary Color',
  colorValue: '#0066cc',
  textValue: '#0066cc',
  onColorChange: vi.fn(),
  onTextChange: vi.fn(),
  placeholder: '#0066cc',
  error: undefined,
  contrastResult: null,
  ariaLabel: 'Primary color hex value',
};

describe('ColorPickerField', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders without crashing', () => {
    const { container } = wrap(<ColorPickerField {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows the label text', () => {
    wrap(<ColorPickerField {...defaultProps} />);
    expect(screen.getByText('Primary Color')).toBeTruthy();
  });

  it('renders color input', () => {
    wrap(<ColorPickerField {...defaultProps} />);
    expect(screen.getByTestId('input-color')).toBeTruthy();
  });

  it('renders text input', () => {
    wrap(<ColorPickerField {...defaultProps} />);
    expect(screen.getByTestId('input-text')).toBeTruthy();
  });

  it('color input has correct value', () => {
    wrap(<ColorPickerField {...defaultProps} />);
    const colorInput = screen.getByTestId('input-color') as HTMLInputElement;
    expect(colorInput.value).toBe('#0066cc');
  });

  it('text input has correct value', () => {
    wrap(<ColorPickerField {...defaultProps} />);
    const textInput = screen.getByTestId('input-text') as HTMLInputElement;
    expect(textInput.value).toBe('#0066cc');
  });

  it('calls onColorChange when color input changes', () => {
    const onColorChange = vi.fn();
    wrap(<ColorPickerField {...defaultProps} onColorChange={onColorChange} />);
    fireEvent.change(screen.getByTestId('input-color'), { target: { value: '#ff0000' } });
    expect(onColorChange).toHaveBeenCalledWith('#ff0000');
  });

  it('calls onTextChange when text input changes', () => {
    const onTextChange = vi.fn();
    wrap(<ColorPickerField {...defaultProps} onTextChange={onTextChange} />);
    fireEvent.change(screen.getByTestId('input-text'), { target: { value: '#ff0000' } });
    expect(onTextChange).toHaveBeenCalledWith('#ff0000');
  });

  it('shows error message when error prop is provided', () => {
    wrap(<ColorPickerField {...defaultProps} error="Must be a valid hex color" />);
    expect(screen.getByText('Must be a valid hex color')).toBeTruthy();
  });

  it('does not show error when error is undefined', () => {
    wrap(<ColorPickerField {...defaultProps} error={undefined} />);
    expect(screen.queryByText('Must be a valid hex color')).toBeNull();
  });

  it('shows passing contrast message when contrast passes', () => {
    wrap(
      <ColorPickerField
        {...defaultProps}
        contrastResult={{ passes: true, message: 'Good contrast ratio', isCritical: false }}
      />
    );
    expect(screen.getByText('Good contrast ratio')).toBeTruthy();
  });

  it('shows failing contrast message when contrast fails', () => {
    wrap(
      <ColorPickerField
        {...defaultProps}
        contrastResult={{ passes: false, message: 'Contrast too low', isCritical: true }}
      />
    );
    expect(screen.getByText('Contrast too low')).toBeTruthy();
  });

  it('shows suggestion text when contrast fails with suggestion', () => {
    wrap(
      <ColorPickerField
        {...defaultProps}
        contrastResult={{
          passes: false,
          message: 'Contrast too low',
          suggestion: 'Try a darker shade',
          isCritical: false,
        }}
      />
    );
    expect(screen.getByText(/Try a darker shade/)).toBeTruthy();
  });

  it('does not show contrast result when contrastResult is null', () => {
    wrap(<ColorPickerField {...defaultProps} contrastResult={null} />);
    expect(screen.queryByText('Good contrast ratio')).toBeNull();
  });

  it('renders with custom label', () => {
    wrap(<ColorPickerField {...defaultProps} label="Accent Color" />);
    expect(screen.getByText('Accent Color')).toBeTruthy();
  });

  it('text input has correct aria-label', () => {
    wrap(<ColorPickerField {...defaultProps} ariaLabel="Accent color value" />);
    const textInput = screen.getByTestId('input-text');
    expect(textInput.getAttribute('aria-label')).toBe('Accent color value');
  });
});
