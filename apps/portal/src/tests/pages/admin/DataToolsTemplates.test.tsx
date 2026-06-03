import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/templates/csv-templates', () => ({
  downloadStudentsTemplate: vi.fn(),
  downloadStaffTemplate: vi.fn(),
  downloadClassesTemplate: vi.fn(),
  downloadFeesTemplate: vi.fn(),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div data-testid="cardcontent" {...p}>{children}</div>,
  CardHeader: ({ children, ...p }: any) => <div data-testid="cardheader" {...p}>{children}</div>,
  CardTitle: ({ children, ...p }: any) => <div data-testid="cardtitle" {...p}>{children}</div>,
  CardDescription: ({ children, ...p }: any) => <div data-testid="carddescription" {...p}>{children}</div>,
}));
vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...p }: any) => <button {...p}>{children}</button> }));

import { CsvTemplatesCard, BulkImportCard } from '@/pages/admin/DataToolsTemplates';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DataToolsTemplates', () => {
  describe('CsvTemplatesCard', () => {
    it('renders without crashing', () => {
      const { container } = wrap(<CsvTemplatesCard />);
      expect(container).toBeTruthy();
    });

    it('renders CSV Templates heading', () => {
      const { getByText } = wrap(<CsvTemplatesCard />);
      expect(getByText('CSV Templates')).toBeTruthy();
    });

    it('renders all 4 template cards', () => {
      const { getByText } = wrap(<CsvTemplatesCard />);
      expect(getByText('Students Import')).toBeTruthy();
      expect(getByText('Staff Import')).toBeTruthy();
      expect(getByText('Classes & Sections')).toBeTruthy();
      expect(getByText('Fee Structures')).toBeTruthy();
    });
  });

  describe('BulkImportCard', () => {
    it('renders without crashing', () => {
      const { container } = wrap(<BulkImportCard onOpenImport={vi.fn()} />);
      expect(container).toBeTruthy();
    });

    it('renders Bulk Import heading', () => {
      const { getByText } = wrap(<BulkImportCard onOpenImport={vi.fn()} />);
      expect(getByText('Bulk Import')).toBeTruthy();
    });
  });
});
