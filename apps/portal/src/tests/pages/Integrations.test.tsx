/**
 * Tests for Integrations page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'p1', tenant_id: 't1' },
  }),
}));

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: null, isLoading: false }),
}));

vi.mock('@/lib/api/settings', () => ({
  fetchTenantCountryPreset: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: any) => <div data-testid="dashboard-layout">{children}</div>,
}));

vi.mock('@/components/integrations/SMSIntegrationCard', () => ({
  SMSIntegrationCard: () => <div data-testid="sms-card">SMS Card</div>,
}));

vi.mock('@/components/integrations/WhatsAppIntegrationCard', () => ({
  WhatsAppIntegrationCard: () => <div data-testid="whatsapp-card">WhatsApp Card</div>,
}));

vi.mock('@/components/integrations/PaymentGatewayCard', () => ({
  PaymentGatewayCard: () => <div data-testid="payment-card">Payment Card</div>,
}));

import Integrations from '@/pages/Integrations';

describe('Integrations page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crash', () => {
    render(<Integrations />);
    expect(screen.getByText('Integrations')).toBeInTheDocument();
  });

  it('shows page description', () => {
    render(<Integrations />);
    expect(screen.getByText('Connect external services to enhance your school management system')).toBeInTheDocument();
  });

  it('shows Communication Channels heading', () => {
    render(<Integrations />);
    expect(screen.getByText('Communication Channels')).toBeInTheDocument();
  });

  it('renders SMS integration card', () => {
    render(<Integrations />);
    expect(screen.getByTestId('sms-card')).toBeInTheDocument();
  });

  it('renders WhatsApp integration card', () => {
    render(<Integrations />);
    expect(screen.getByTestId('whatsapp-card')).toBeInTheDocument();
  });
});
