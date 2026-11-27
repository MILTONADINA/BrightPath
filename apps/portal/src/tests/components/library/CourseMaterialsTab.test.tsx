import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
// FR-001: the LMS materials capability is enabled for these content tests.
vi.mock('@/hooks/useLmsCapabilities', () => ({
  useLmsCapabilities: () => ({ data: ['materials'], isSuccess: true, isPending: false, isError: false, refetch: vi.fn() }),
  useLmsCapability: (capability: string) => ({ isCapabilityEnabled: capability === 'materials', isSuccess: true, isPending: false, isError: false, refetch: vi.fn() }),
}));


vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ children, ...props }: any) => <div data-testid="alertdialog" {...props}>{children}</div>,
  AlertDialogAction: ({ children, ...props }: any) => <div data-testid="alertdialogaction" {...props}>{children}</div>,
  AlertDialogCancel: ({ children, ...props }: any) => <div data-testid="alertdialogcancel" {...props}>{children}</div>,
  AlertDialogContent: ({ children, ...props }: any) => <div data-testid="alertdialogcontent" {...props}>{children}</div>,
  AlertDialogDescription: ({ children, ...props }: any) => <div data-testid="alertdialogdescription" {...props}>{children}</div>,
  AlertDialogFooter: ({ children, ...props }: any) => <div data-testid="alertdialogfooter" {...props}>{children}</div>,
  AlertDialogHeader: ({ children, ...props }: any) => <div data-testid="alertdialogheader" {...props}>{children}</div>,
  AlertDialogTitle: ({ children, ...props }: any) => <div data-testid="alertdialogtitle" {...props}>{children}</div>
}));

vi.mock('@/components/library/UploadMaterialDialog', () => ({
  UploadMaterialDialog: (props: any) => <div data-testid="UploadMaterialDialog">{props.children || 'UploadMaterialDialog'}</div>
}));

import { CourseMaterialsTab } from '@/components/library/CourseMaterialsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CourseMaterialsTab', () => {
  it('renders CourseMaterialsTab without crashing', () => {
    const { container } = wrap(<CourseMaterialsTab />);
    expect(container).toBeTruthy();
  });
});
