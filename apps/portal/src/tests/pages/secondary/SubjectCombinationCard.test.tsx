import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>,
}));

import { SubjectCombinationCard } from '@/pages/secondary/SubjectCombinationCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const getStreamColor = vi.fn(() => 'bg-blue-600');

const combo = {
  id: 'c1',
  name: 'Pure Sciences',
  code: 'SCI-1',
  stream: 'sciences',
  compulsory_subjects: ['Mathematics', 'English'],
  elective_subjects: ['Physics', 'Chemistry', 'Biology'],
  student_count: 42,
};

describe('SubjectCombinationCard', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<SubjectCombinationCard combo={combo} getStreamColor={getStreamColor} />);
    expect(container).toBeTruthy();
  });

  it('renders combo name and code', () => {
    const { container } = wrap(<SubjectCombinationCard combo={combo} getStreamColor={getStreamColor} />);
    expect(container.textContent).toContain('Pure Sciences');
    expect(container.textContent).toContain('SCI-1');
  });

  it('renders with no optional fields', () => {
    const minimalCombo = { name: 'Arts', code: 'ART-1', stream: 'arts' };
    const { container } = wrap(<SubjectCombinationCard combo={minimalCombo} getStreamColor={getStreamColor} />);
    expect(container).toBeTruthy();
  });

  it('renders student count', () => {
    const { container } = wrap(<SubjectCombinationCard combo={combo} getStreamColor={getStreamColor} />);
    expect(container.textContent).toContain('42');
  });

  it('View Students is disabled with a coming-soon tooltip, not a dead control (R29-04 sibling regression)', () => {
    const { getByText } = wrap(<SubjectCombinationCard combo={combo} getStreamColor={getStreamColor} />);
    const viewBtn = getByText('View Students').closest('button') as HTMLButtonElement;
    expect(viewBtn.disabled).toBe(true);
    expect(viewBtn.getAttribute('title')).toContain('coming soon');
  });
});
