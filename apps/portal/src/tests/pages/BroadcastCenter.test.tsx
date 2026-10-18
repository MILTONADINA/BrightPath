/**
 * Tests for BroadcastCenter page
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  Link: (p: any) => <a {...p} />,
}));

const reads = vi.hoisted(() => ({ logsError: null as Error | null, templatesError: null as Error | null, refetchLogs: vi.fn(), refetchTemplates: vi.fn() }));

vi.mock('@/hooks/useBroadcastLogs', () => ({
  useBroadcastLogs: () => ({
    logs: [],
    isLoading: false,
    error: reads.logsError,
    refetch: reads.refetchLogs,
    createBroadcast: vi.fn(),
  }),
}));

vi.mock('@/hooks/useCommunicationTemplates', () => ({
  useCommunicationTemplates: () => ({
    templates: [],
    isLoading: false,
    error: reads.templatesError,
    refetch: reads.refetchTemplates,
  }),
}));

vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: ({ retry }: any) => <button onClick={retry}>Retry broadcasts</button> }));

import BroadcastCenter from '@/pages/BroadcastCenter';

describe('BroadcastCenter page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    reads.logsError = null;
    reads.templatesError = null;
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

  it.each(['logsError', 'templatesError'] as const)('blocks false broadcast UI and retries both reads when %s occurs', (failedRead) => {
    reads[failedRead] = new Error('broadcast data unavailable');
    render(<BroadcastCenter />);
    expect(screen.queryByText('New Broadcast')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry broadcasts' }));
    expect(reads.refetchLogs).toHaveBeenCalledOnce();
    expect(reads.refetchTemplates).toHaveBeenCalledOnce();
  });
});
