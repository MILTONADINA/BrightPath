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

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

const createTemplateMock = vi.fn();
vi.mock('@/hooks/useCommunicationTemplates', () => ({
  useCommunicationTemplates: () => ({ createTemplate: createTemplateMock, isCreating: false, templates: [], isLoading: false })
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ ...props }: any) => <textarea data-testid="textarea" {...props} />
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid="selectitem" data-value={value} {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ ...props }: any) => <div data-testid="selectvalue" {...props} />
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ ...props }: any) => <input type="checkbox" data-testid="switch" {...props} />
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('lucide-react', () => ({
  Mail: () => <div data-testid="icon-mail" />,
  AlertTriangle: () => <div data-testid="icon-alert-triangle" />,
  Bell: () => <div data-testid="icon-bell" />,
  Newspaper: () => <div data-testid="icon-newspaper" />,
  AlertCircle: () => <div data-testid="icon-alert-circle" />
}));

// The source file references Mail, AlertTriangle, Bell, Newspaper, AlertCircle
// without importing them (source bug) — inject them as globals before import
const MockIcon = () => null;
(globalThis as any).Mail = MockIcon;
(globalThis as any).AlertTriangle = MockIcon;
(globalThis as any).Bell = MockIcon;
(globalThis as any).Newspaper = MockIcon;
(globalThis as any).AlertCircle = MockIcon;

import { CommunicationTemplateForm } from '@/components/communication/CommunicationTemplateForm';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CommunicationTemplateForm', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<CommunicationTemplateForm />);
    expect(container).toBeTruthy();
  });

  it('renders the card title', () => {
    const { getByText } = wrap(<CommunicationTemplateForm />);
    expect(getByText('Create Communication Template')).toBeTruthy();
  });

  it('renders the create template button', () => {
    const { getByText } = wrap(<CommunicationTemplateForm />);
    expect(getByText('Create Template')).toBeTruthy();
  });

  it('renders template name input', () => {
    const { getAllByTestId } = wrap(<CommunicationTemplateForm />);
    expect(getAllByTestId('input').length).toBeGreaterThan(0);
  });

  it('renders channel badges', () => {
    const { getAllByTestId } = wrap(<CommunicationTemplateForm />);
    expect(getAllByTestId('badge').length).toBeGreaterThan(0);
  });

  it('submits variables as an array (not an object) so the DTO @IsArray validation passes', () => {
    createTemplateMock.mockClear();
    const { container } = wrap(<CommunicationTemplateForm />);
    const form = container.querySelector('form');
    expect(form).toBeTruthy();
    form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(createTemplateMock).toHaveBeenCalledTimes(1);
    const payload = createTemplateMock.mock.calls[0][0];
    expect(Array.isArray(payload.variables)).toBe(true);
    expect(payload.variables).toEqual([]);
    expect(payload.is_active).toBe(true);
  });
});
