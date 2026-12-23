import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { downloadStaffTemplate, downloadStudentsTemplate } from '@/lib/templates/csv-templates';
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
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('CsvTemplatesCard', () => {
    it('downloads the matching template and confirms it with a success toast', async () => {
      const { getAllByRole } = wrap(<CsvTemplatesCard />);
      const buttons = getAllByRole('button');
      expect(buttons).toHaveLength(4);
      fireEvent.click(buttons[1]);
      await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Staff Import template downloaded'));
      expect(downloadStaffTemplate).toHaveBeenCalledTimes(1);
      expect(downloadStudentsTemplate).not.toHaveBeenCalled();
    });

    it('shows an error toast, not a success toast, when the download fails', async () => {
      vi.mocked(downloadStudentsTemplate).mockImplementationOnce(() => {
        throw new Error('blocked');
      });
      const { getAllByRole } = wrap(<CsvTemplatesCard />);
      fireEvent.click(getAllByRole('button')[0]);
      await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Failed to download template'));
      expect(toast.success).not.toHaveBeenCalled();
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
    it('opens the import for the clicked template type', () => {
      const onOpenImport = vi.fn();
      const { getByRole } = wrap(<BulkImportCard onOpenImport={onOpenImport} />);
      fireEvent.click(getByRole('button', { name: /Import Students/ }));
      expect(onOpenImport).toHaveBeenCalledWith('students');
      fireEvent.click(getByRole('button', { name: /Import Fee Structures/ }));
      expect(onOpenImport).toHaveBeenLastCalledWith('fees');
      expect(getByRole('button', { name: /Import Classes & Sections/ })).toBeInTheDocument();
    });

    it('renders Bulk Import heading', () => {
      const { getByText } = wrap(<BulkImportCard onOpenImport={vi.fn()} />);
      expect(getByText('Bulk Import')).toBeTruthy();
    });
  });
});
