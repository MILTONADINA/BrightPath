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
  it('renders without crashing with no equipment', () => {
    const { container } = wrap(
      <EquipmentTab
        equipment={undefined}
        equipmentLoading={false}
        searchTerm=""
        onSearchTermChange={vi.fn()}
        onLogMaintenance={vi.fn()}
      />
    );
    expect(container).toBeTruthy();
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

  it('renders equipment rows when equipment provided', () => {
    const equipment = [
      {
        id: 'eq1',
        name: 'Lathe Machine',
        equipment_code: 'LM-001',
        category: 'Heavy Machinery',
        status: 'available',
        condition: 'good',
        location: 'Workshop A',
        brand: 'Siemens',
        model: 'SX-100',
        next_maintenance_date: null,
        last_maintenance_date: null,
      }
    ];
    const { getByText } = wrap(
      <EquipmentTab
        equipment={equipment as any}
        equipmentLoading={false}
        searchTerm=""
        onSearchTermChange={vi.fn()}
        onLogMaintenance={vi.fn()}
      />
    );
    expect(getByText('Lathe Machine')).toBeTruthy();
  });
});
