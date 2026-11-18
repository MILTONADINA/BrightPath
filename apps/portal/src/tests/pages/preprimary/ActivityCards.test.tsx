import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('date-fns', () => ({
  format: vi.fn(() => 'Jan 1, 2024'),
}));

vi.mock('@/lib/api/institution', () => ({}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

import { ActivityCards } from '@/pages/preprimary/ActivityCards';
import type { ActivityAssessment } from '@/lib/api/institution';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockAssessments: ActivityAssessment[] = [
  {
    id: 'a1',
    tenant_id: 't1',
    student_id: 's1',
    assessed_by: 'teacher-1',
    created_at: '2024-01-01T10:00:00Z',
    activity_type: 'play',
    activity_name: 'Block Building',
    engagement_level: 'high',
    assessment_date: '2024-01-01T10:00:00Z',
    student: { first_name: 'Amara', last_name: 'Kwesi' },
    skill_demonstrated: ['Fine Motor', 'Problem Solving'],
    observations: 'Child stacked 5 blocks successfully.',
  },
];

describe('ActivityCards', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ActivityCards assessments={[]} isLoading={false} />);
    expect(container).toBeTruthy();
  });

  it('shows loading text when isLoading=true', () => {
    const { getByText } = wrap(<ActivityCards assessments={undefined} isLoading={true} />);
    expect(getByText('Loading assessments...')).toBeTruthy();
  });

  it('shows empty state when no assessments', () => {
    const { getByText } = wrap(<ActivityCards assessments={[]} isLoading={false} />);
    expect(getByText(/No activity assessments found/)).toBeTruthy();
  });

  it('renders activity cards when assessments provided', () => {
    const { getByText } = wrap(<ActivityCards assessments={mockAssessments} isLoading={false} />);
    expect(getByText('Block Building')).toBeTruthy();
  });

  it('renders engagement level badge', () => {
    const { getByText } = wrap(<ActivityCards assessments={mockAssessments} isLoading={false} />);
    expect(getByText('high engagement')).toBeTruthy();
  });

  it('renders skills demonstrated', () => {
    const { getByText } = wrap(<ActivityCards assessments={mockAssessments} isLoading={false} />);
    expect(getByText('Fine Motor')).toBeTruthy();
    expect(getByText('Problem Solving')).toBeTruthy();
  });

  it('renders observations', () => {
    const { getByText } = wrap(<ActivityCards assessments={mockAssessments} isLoading={false} />);
    expect(getByText('Child stacked 5 blocks successfully.')).toBeTruthy();
  });

  it('does not render the removed dead-UI Add Photo / Edit controls', () => {
    const { queryByText } = wrap(<ActivityCards assessments={mockAssessments} isLoading={false} />);
    expect(queryByText('Add Photo')).toBeNull();
    expect(queryByText('Edit')).toBeNull();
  });
});
