import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@mui/icons-material/AutoAwesome', () => ({ default: (props: any) => <span data-testid="auto-awesome-icon" {...props} /> }));
vi.mock('@mui/icons-material/Cancel', () => ({ default: (props: any) => <span data-testid="cancel-icon" {...props} /> }));
vi.mock('@mui/icons-material/Check', () => ({ default: (props: any) => <span data-testid="check-icon" {...props} /> }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
}));

import { AiSuggestionButton, AiSuggestionCard } from '@/components/communication/AiSuggestionPanel';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('AiSuggestionButton', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <AiSuggestionButton isGeneratingAI={false} subject="Test subject" onSuggest={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('shows Suggest Message text when not generating', () => {
    wrap(<AiSuggestionButton isGeneratingAI={false} subject="Test subject" onSuggest={vi.fn()} />);
    expect(screen.getByText('Suggest Message')).toBeTruthy();
  });

  it('shows Generating... when isGeneratingAI is true', () => {
    wrap(<AiSuggestionButton isGeneratingAI={true} subject="Test subject" onSuggest={vi.fn()} />);
    expect(screen.getByText('Generating...')).toBeTruthy();
  });

  it('is disabled when subject is empty', () => {
    wrap(<AiSuggestionButton isGeneratingAI={false} subject="" onSuggest={vi.fn()} />);
    const btn = screen.getByTestId('button');
    expect(btn).toBeDisabled();
  });

  it('is disabled when isGeneratingAI is true', () => {
    wrap(<AiSuggestionButton isGeneratingAI={true} subject="Test" onSuggest={vi.fn()} />);
    const btn = screen.getByTestId('button');
    expect(btn).toBeDisabled();
  });

  it('calls onSuggest when clicked', () => {
    const onSuggest = vi.fn();
    wrap(<AiSuggestionButton isGeneratingAI={false} subject="Test subject" onSuggest={onSuggest} />);
    fireEvent.click(screen.getByTestId('button'));
    expect(onSuggest).toHaveBeenCalledTimes(1);
  });
});

describe('AiSuggestionCard', () => {
  it('renders nothing when showAiSuggestion is false', () => {
    const { container } = wrap(
      <AiSuggestionCard aiSuggestion="suggestion" showAiSuggestion={false} onUseSuggestion={vi.fn()} onDismiss={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders nothing when aiSuggestion is null', () => {
    const { container } = wrap(
      <AiSuggestionCard aiSuggestion={null} showAiSuggestion={true} onUseSuggestion={vi.fn()} onDismiss={vi.fn()} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders AI suggestion text when shown', () => {
    wrap(
      <AiSuggestionCard aiSuggestion="Here is a suggestion" showAiSuggestion={true} onUseSuggestion={vi.fn()} onDismiss={vi.fn()} />
    );
    expect(screen.getByText('Here is a suggestion')).toBeTruthy();
    expect(screen.getByText('AI Suggestion')).toBeTruthy();
  });

  it('calls onUseSuggestion when Use This is clicked', () => {
    const onUseSuggestion = vi.fn();
    wrap(
      <AiSuggestionCard aiSuggestion="suggestion" showAiSuggestion={true} onUseSuggestion={onUseSuggestion} onDismiss={vi.fn()} />
    );
    fireEvent.click(screen.getByText('Use This'));
    expect(onUseSuggestion).toHaveBeenCalledTimes(1);
  });

  it('calls onDismiss when Dismiss is clicked', () => {
    const onDismiss = vi.fn();
    wrap(
      <AiSuggestionCard aiSuggestion="suggestion" showAiSuggestion={true} onUseSuggestion={vi.fn()} onDismiss={onDismiss} />
    );
    fireEvent.click(screen.getByText('Dismiss'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
