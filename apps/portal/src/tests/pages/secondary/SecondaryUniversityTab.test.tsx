import { describe, it, expect, vi } from 'vitest';
import { render, within } from '@testing-library/react';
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
  it('preserves every supplied university row and its exact values', () => {
    const { getByTestId, getAllByTestId } = wrap(<SecondaryUniversityTab universityStats={universityStats} />);
    const list = within(getByTestId('university-application-list'));

    expect(list.getAllByTestId('university-application-row')).toHaveLength(2);
    expect(list.getByText('University of Nairobi')).toBeTruthy();
    expect(list.getByText('20 applications')).toBeTruthy();
    expect(list.getByText('15')).toBeTruthy();
    expect(list.getByText('75% success')).toBeTruthy();
    expect(list.getByText('Kenyatta University')).toBeTruthy();
    expect(list.getByText('18 applications')).toBeTruthy();
    expect(list.getByText('10')).toBeTruthy();
    expect(list.getByText('56% success')).toBeTruthy();
    expect(getAllByTestId('badge')).toHaveLength(2);
  });

  it('labels absent analytics without inventing placement totals', () => {
    const { getByText, getAllByTestId, queryByText } = wrap(<SecondaryUniversityTab universityStats={[]} />);

    expect(getAllByTestId('card')).toHaveLength(1);
    expect(getByText('University application analytics are unavailable.')).toBeTruthy();
    expect(queryByText('KUCCPS/JAAB Summary')).toBeNull();
    expect(queryByText('University Placements')).toBeNull();
    expect(queryByText('College Placements')).toBeNull();
    expect(queryByText('TVET Placements')).toBeNull();
  });
});
