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

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>,
}));

import { SecondaryUniversityTab } from '@/pages/secondary/SecondaryUniversityTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const universityStats = [
  { university: 'University of Nairobi', applications: 20, accepted: 15 },
  { university: 'Kenyatta University', applications: 18, accepted: 10 },
];

describe('SecondaryUniversityTab', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<SecondaryUniversityTab universityStats={universityStats} />);
    expect(container).toBeTruthy();
  });

  it('renders with empty university stats', () => {
    const { container } = wrap(<SecondaryUniversityTab universityStats={[]} />);
    expect(container).toBeTruthy();
  });

  it('renders KUCCPS summary section', () => {
    const { container } = wrap(<SecondaryUniversityTab universityStats={universityStats} />);
    expect(container.textContent).toContain('KUCCPS');
  });
});
