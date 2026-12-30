import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: { title: string; description: string }) => <header><h1>{title}</h1><p>{description}</p></header>,
}));
vi.mock('@/components/admin/boarding/K12BoardingTab', () => ({
  K12BoardingTab: () => <div data-testid="k12boardingtab" />,
}));
vi.mock('@/components/admin/boarding/TertiaryHostelTab', () => ({
  TertiaryHostelTab: () => <div data-testid="tertiaryhosteltab" />,
}));

import BoardingManagementPage from '@/pages/admin/BoardingManagement';

describe('BoardingManagementPage', () => {
  it('opens on the K-12 Boarding tab under the Boarding & Hostel Management heading', () => {
    render(<BoardingManagementPage />);
    expect(screen.getByRole('heading', { name: 'Boarding & Hostel Management' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'K-12 Boarding' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('k12boardingtab')).toBeInTheDocument();
    expect(screen.queryByTestId('tertiaryhosteltab')).toBeNull();
  });

  it('switches to the tertiary hostel management when University Hostels is chosen', () => {
    render(<BoardingManagementPage />);
    fireEvent.click(screen.getByRole('tab', { name: 'University Hostels' }));
    expect(screen.getByRole('tab', { name: 'University Hostels' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('tertiaryhosteltab')).toBeInTheDocument();
    expect(screen.queryByTestId('k12boardingtab')).toBeNull();
  });
});
