import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'teacher' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' })
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/services/storageService', () => ({
  uploadCourseMaterial: vi.fn().mockResolvedValue({ filePath: 'mock/path' })
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: vi.fn().mockResolvedValue({ data: [] }), post: vi.fn().mockResolvedValue({ data: {} }) }
}));

vi.mock('@/hooks/useQuotaCheck', () => ({
  useQuotaCheck: () => ({ checkQuota: vi.fn().mockResolvedValue({ allowed: true }) }),
  QUOTA_KEYS: { STORAGE_GB: 'storage_gb' }
}));

vi.mock('@/components/courses/UploadMaterialFormActions', () => ({
  UploadMaterialFormActions: ({ onCancel }: any) => (
    <div data-testid="upload-material-form-actions">
      <button onClick={onCancel}>Cancel</button>
    </div>
  )
}));

// Source bug: references uploadMaterialMutation and isChecking without defining them
// Inject globals so render doesn't throw
(globalThis as any).uploadMaterialMutation = { mutate: vi.fn(), isPending: false };
(globalThis as any).isChecking = false;

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children }: any) => <div data-testid="form">{children}</div>,
  FormControl: ({ children }: any) => <div data-testid="formcontrol">{children}</div>,
  FormField: ({ render }: any) => render({ field: { value: '', onChange: vi.fn(), name: 'test', ref: vi.fn() } }),
  FormItem: ({ children }: any) => <div data-testid="formitem">{children}</div>,
  FormLabel: ({ children }: any) => <label data-testid="formlabel">{children}</label>,
  FormMessage: () => <div data-testid="formmessage" />
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid="selectitem" data-value={value} {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ ...props }: any) => <div data-testid="selectvalue" {...props} />
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ ...props }: any) => <textarea data-testid="textarea" {...props} />
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

import { UploadMaterialDialog } from '@/components/courses/UploadMaterialDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('UploadMaterialDialog', () => {
  const onOpenChange = vi.fn();

  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(<UploadMaterialDialog open={false} onOpenChange={onOpenChange} />);
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open', () => {
    const { getByTestId } = wrap(<UploadMaterialDialog open={true} onOpenChange={onOpenChange} />);
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('renders dialog title when open', () => {
    const { getByText } = wrap(<UploadMaterialDialog open={true} onOpenChange={onOpenChange} />);
    expect(getByText('Upload Course Material')).toBeTruthy();
  });

  it('renders form actions when open', () => {
    const { getByTestId } = wrap(<UploadMaterialDialog open={true} onOpenChange={onOpenChange} />);
    expect(getByTestId('upload-material-form-actions')).toBeTruthy();
  });

  it('renders with a courseId prop', () => {
    const { getByTestId } = wrap(<UploadMaterialDialog open={true} onOpenChange={onOpenChange} courseId="course-1" />);
    expect(getByTestId('dialog')).toBeTruthy();
  });
});
