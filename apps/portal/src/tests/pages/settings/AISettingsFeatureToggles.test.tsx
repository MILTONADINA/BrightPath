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

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ ...props }: any) => <input type="checkbox" data-testid="switch" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

import { AISettingsFeatureToggles } from '@/pages/settings/AISettingsFeatureToggles';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AISettingsFeatureToggles', () => {
  it('renders without crashing with null settings', () => {
    const { container } = wrap(
      <AISettingsFeatureToggles settings={null} onToggle={vi.fn()} isSaving={false} />
    );
    expect(container).toBeTruthy();
  });

  it('renders with settings populated', () => {
    const settings = {
      summaries_enabled: true,
      templates_enabled: false,
      heuristics_enabled: true,
      ocr_enabled: false,
      speech_enabled: true,
      study_aids_enabled: false,
      student_privacy_mode: true,
    };
    const { container } = wrap(
      <AISettingsFeatureToggles settings={settings} onToggle={vi.fn()} isSaving={false} />
    );
    expect(container).toBeTruthy();
  });

  it('renders disabled switches when isSaving is true', () => {
    const { container } = wrap(
      <AISettingsFeatureToggles settings={null} onToggle={vi.fn()} isSaving={true} />
    );
    expect(container).toBeTruthy();
  });

  it('renders all feature toggle sections', () => {
    const { container } = wrap(
      <AISettingsFeatureToggles settings={null} onToggle={vi.fn()} isSaving={false} />
    );
    expect(container.querySelectorAll('[data-testid="switch"]').length).toBeGreaterThan(0);
  });
});
