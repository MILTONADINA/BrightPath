import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() }
}));

vi.mock('@/hooks/useTvet', () => ({
  useTVETEquipment: () => ({ data: [], isLoading: false }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />
}));

import { EquipmentTab } from '@/pages/tvetadmin/workshop/EquipmentTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('EquipmentTab', () => {
  it('treats undefined equipment as an empty list and shows the empty state', () => {
    const { getByText, queryByText } = wrap(
      <EquipmentTab
        equipment={undefined}
        equipmentLoading={false}
        searchTerm=""
        onSearchTermChange={vi.fn()}
        onLogMaintenance={vi.fn()}
      />
    );
    expect(getByText('No equipment found')).toBeInTheDocument();
    expect(queryByText('Loading equipment...')).toBeNull();
  });

  it('shows empty state when equipment is empty without an inert add-equipment CTA', () => {
    const { getByText, queryByText } = wrap(
      <EquipmentTab
        equipment={[]}
        equipmentLoading={false}
        searchTerm=""
        onSearchTermChange={vi.fn()}
        onLogMaintenance={vi.fn()}
      />
    );
    expect(getByText('No equipment found')).toBeTruthy();
    // Dead-UI fix: no click-less "Add your first equipment" button should be rendered
    expect(queryByText('Add your first equipment')).toBeNull();
  });

  it('shows loading state when equipmentLoading is true', () => {
    const { getByText } = wrap(
      <EquipmentTab
        equipment={undefined}
        equipmentLoading={true}
        searchTerm=""
        onSearchTermChange={vi.fn()}
        onLogMaintenance={vi.fn()}
      />
    );
    expect(getByText('Loading equipment...')).toBeTruthy();
  });

  it('renders search input', () => {
    const { getByTestId } = wrap(
      <EquipmentTab
        equipment={[]}
        equipmentLoading={false}
        searchTerm=""
        onSearchTermChange={vi.fn()}
        onLogMaintenance={vi.fn()}
      />
    );
    expect(getByTestId('input')).toBeTruthy();
  });

  it('renders equipment rows using the real backend row shape (name + asset_code)', () => {
    // Shape mirrors the tvet_equipment table: id, name, asset_code, status,
    // workshop_id, timestamps. No category/condition/location/brand/model.
    const equipment = [
      {
        id: 'eq1',
        tenant_id: 't1',
        name: 'Lathe Machine',
        asset_code: 'LM-001',
        status: 'available',
        workshop_id: null,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      }
    ];
    const { getByText, queryByText } = wrap(
      <EquipmentTab
        equipment={equipment as any}
        equipmentLoading={false}
        searchTerm=""
        onSearchTermChange={vi.fn()}
        onLogMaintenance={vi.fn()}
      />
    );
    expect(getByText('Lathe Machine')).toBeTruthy();
    // Code column renders asset_code from the backend row
    expect(getByText('LM-001')).toBeTruthy();
    // Columns with no backing data must not be rendered
    expect(queryByText('Category')).toBeNull();
    expect(queryByText('Condition')).toBeNull();
    expect(queryByText('Location')).toBeNull();
  });

  it('filters the rendered rows by the controlled search term', () => {
    const equipment = [
      { id: 'eq1', name: 'Lathe Machine', asset_code: 'LM-001', status: 'available' },
      { id: 'eq2', name: 'Arc Welder', asset_code: 'AW-002', status: 'maintenance' },
    ];

    const { getByText, queryByText } = wrap(
      <EquipmentTab
        equipment={equipment as any}
        equipmentLoading={false}
        searchTerm="welder"
        onSearchTermChange={vi.fn()}
        onLogMaintenance={vi.fn()}
      />,
    );

    expect(getByText('Arc Welder')).toBeTruthy();
    expect(queryByText('Lathe Machine')).toBeNull();
  });
});
