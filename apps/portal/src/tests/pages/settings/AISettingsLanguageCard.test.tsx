import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ ...props }: any) => <div data-testid="selectvalue" {...props} />,
}));

import { AISettingsLanguageCard } from '@/pages/settings/AISettingsLanguageCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const aiFeatures = [
  { feature_id: 'f1', label: 'Summarisation', description: 'Auto-summarise reports', processing: 'edge' },
  { feature_id: 'f2', label: 'OCR', description: 'Scan mark sheets', processing: 'local' },
];

describe('AISettingsLanguageCard', () => {
  it('renders without crashing with null settings', () => {
    const { container } = wrap(
      <AISettingsLanguageCard settings={null} onLanguageChange={vi.fn()} aiFeatures={aiFeatures} />
    );
    expect(container).toBeTruthy();
  });

  it('renders with settings', () => {
    const settings = { default_tts_language: 'sw-KE', default_stt_language: 'fr-FR' };
    const { container } = wrap(
      <AISettingsLanguageCard settings={settings} onLanguageChange={vi.fn()} aiFeatures={aiFeatures} />
    );
    expect(container).toBeTruthy();
  });

  it('renders with empty aiFeatures list', () => {
    const { container } = wrap(
      <AISettingsLanguageCard settings={null} onLanguageChange={vi.fn()} aiFeatures={[]} />
    );
    expect(container).toBeTruthy();
  });

  it('renders feature items', () => {
    const { container } = wrap(
      <AISettingsLanguageCard settings={null} onLanguageChange={vi.fn()} aiFeatures={aiFeatures} />
    );
    expect(container.textContent).toContain('Summarisation');
    expect(container.textContent).toContain('OCR');
  });
});
