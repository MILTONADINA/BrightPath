/**
 * Tests for BroadcastCenter page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  Link: (p: any) => <a {...p} />,
}));

vi.mock('@/hooks/useBroadcastLogs', () => ({
  useBroadcastLogs: () => ({
    logs: [],
    isLoading: false,
    createBroadcast: vi.fn(),
  }),
}));

vi.mock('@/hooks/useCommunicationTemplates', () => ({
  useCommunicationTemplates: () => ({
    templates: [],
  }),
}));

import BroadcastCenter from '@/pages/BroadcastCenter';

describe('BroadcastCenter page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders without crash', () => {
    render(<BroadcastCenter />);
    expect(screen.getByText('Broadcast Center')).toBeInTheDocument();
  });

  it('shows page description', () => {
    render(<BroadcastCenter />);
    expect(screen.getByText('Send messages to multiple schools and track delivery')).toBeInTheDocument();
  });

  it('shows Compose and History tabs', () => {
    render(<BroadcastCenter />);
    expect(screen.getByText('Compose')).toBeInTheDocument();
    expect(screen.getByText('History')).toBeInTheDocument();
  });

  it('shows New Broadcast card in compose tab', () => {
    render(<BroadcastCenter />);
    expect(screen.getByText('New Broadcast')).toBeInTheDocument();
    expect(screen.getByText('Send a message across your organization')).toBeInTheDocument();
  });

  it('shows form fields', () => {
    render(<BroadcastCenter />);
    expect(screen.getByText('Broadcast Scope')).toBeInTheDocument();
    expect(screen.getByLabelText('Subject')).toBeInTheDocument();
    expect(screen.getByLabelText('Message Content')).toBeInTheDocument();
    expect(screen.getByText('Channels')).toBeInTheDocument();
    expect(screen.getByLabelText('Estimated Recipients')).toBeInTheDocument();
  });

  it('shows channel badges', () => {
    render(<BroadcastCenter />);
    expect(screen.getByText('EMAIL')).toBeInTheDocument();
    expect(screen.getByText('SMS')).toBeInTheDocument();
    expect(screen.getByText('IN APP')).toBeInTheDocument();
    expect(screen.getByText('PUSH')).toBeInTheDocument();
  });

  it('shows Send Broadcast button', () => {
    render(<BroadcastCenter />);
    expect(screen.getByText('Send Broadcast')).toBeInTheDocument();
  });
});
