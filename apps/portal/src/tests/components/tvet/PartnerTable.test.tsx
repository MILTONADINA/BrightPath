import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/tvet', () => ({}));

vi.mock('@mui/icons-material/Edit', () => ({ default: () => <span>edit</span> }));
vi.mock('@mui/icons-material/Delete', () => ({ default: () => <span>del</span> }));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: any) => <table>{children}</table>,
  TableHeader: ({ children }: any) => <thead>{children}</thead>,
  TableBody: ({ children }: any) => <tbody>{children}</tbody>,
  TableRow: ({ children }: any) => <tr>{children}</tr>,
  TableHead: ({ children }: any) => <th>{children}</th>,
  TableCell: ({ children, colSpan }: any) => <td colSpan={colSpan}>{children}</td>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, 'aria-label': ariaLabel }: any) => (
    <button onClick={onClick} aria-label={ariaLabel}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: any) => <span data-variant={variant}>{children}</span>,
}));

import { PartnerTable } from '@/components/tvet/PartnerTable';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockPartners = [
  {
    id: 'p1',
    company_name: 'Acme Industries',
    industry_sector: 'Manufacturing',
    contact_person: 'John Doe',
    max_attachment_slots: 10,
    is_active: true,
  },
  {
    id: 'p2',
    company_name: 'Beta Tech',
    industry_sector: null,
    contact_person: null,
    max_attachment_slots: null,
    is_active: false,
  },
] as any;

describe('PartnerTable', () => {
  it('renders without crashing', () => {
    wrap(<PartnerTable partners={[]} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Company')).toBeTruthy();
  });

  it('shows table headers', () => {
    wrap(<PartnerTable partners={[]} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Company')).toBeTruthy();
    expect(screen.getByText('Sector')).toBeTruthy();
    expect(screen.getByText('Contact')).toBeTruthy();
    expect(screen.getByText('Slots')).toBeTruthy();
    expect(screen.getByText('Status')).toBeTruthy();
    expect(screen.getByText('Actions')).toBeTruthy();
  });

  it('shows empty state when no partners', () => {
    wrap(<PartnerTable partners={[]} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText(/No partners found/i)).toBeTruthy();
  });

  it('renders partner rows', () => {
    wrap(<PartnerTable partners={mockPartners} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Acme Industries')).toBeTruthy();
    expect(screen.getByText('Beta Tech')).toBeTruthy();
  });

  it('shows Active badge for active partner', () => {
    wrap(<PartnerTable partners={mockPartners} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Active')).toBeTruthy();
  });

  it('shows Inactive badge for inactive partner', () => {
    wrap(<PartnerTable partners={mockPartners} onEdit={vi.fn()} onDelete={vi.fn()} />);
    expect(screen.getByText('Inactive')).toBeTruthy();
  });

  it('calls onEdit when edit button clicked', () => {
    const onEdit = vi.fn();
    wrap(<PartnerTable partners={mockPartners} onEdit={onEdit} onDelete={vi.fn()} />);
    fireEvent.click(screen.getByLabelText('Edit Acme Industries'));
    expect(onEdit).toHaveBeenCalledWith(mockPartners[0]);
  });

  it('calls onDelete when delete button clicked', () => {
    const onDelete = vi.fn();
    wrap(<PartnerTable partners={mockPartners} onEdit={vi.fn()} onDelete={onDelete} />);
    fireEvent.click(screen.getByLabelText('Delete Acme Industries'));
    expect(onDelete).toHaveBeenCalledWith('p1');
  });

  it('shows dash for null sector', () => {
    wrap(<PartnerTable partners={mockPartners} onEdit={vi.fn()} onDelete={vi.fn()} />);
    const dashes = screen.getAllByText('-');
    expect(dashes.length).toBeGreaterThan(0);
  });
});
