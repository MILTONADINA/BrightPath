import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('date-fns', () => ({
  format: () => 'Jan 1, 2025 10:00 AM',
}));

const makeMessage = (overrides = {}) => ({
  id: 'msg1',
  subject: 'Fee Reminder',
  created_at: '2025-01-01T10:00:00Z',
  channel: 'email',
  status: 'sent',
  body: 'Please pay your fees.',
  ...overrides,
});

import { TeacherMessageHistory } from '@/pages/teacher/TeacherMessageHistory';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TeacherMessageHistory', () => {
  it('hides message content while collapsed and Show History asks to expand', () => {
    const setShowSentMessages = vi.fn();
    const { getByRole, queryByText } = wrap(
      <TeacherMessageHistory
        allSentMessages={[makeMessage()]}
        showSentMessages={false}
        setShowSentMessages={setShowSentMessages}
      />
    );
    expect(queryByText('Fee Reminder')).not.toBeInTheDocument();
    expect(queryByText('No sent messages yet')).not.toBeInTheDocument();
    fireEvent.click(getByRole('button', { name: 'Show History' }));
    expect(setShowSentMessages).toHaveBeenCalledWith(true);
  });

  it('renders Sent Messages heading', () => {
    const { getByText } = wrap(
      <TeacherMessageHistory
        allSentMessages={[]}
        showSentMessages={false}
        setShowSentMessages={vi.fn()}
      />
    );
    expect(getByText('Sent Messages')).toBeTruthy();
  });

  it('shows Show History button when hidden', () => {
    const { getByText } = wrap(
      <TeacherMessageHistory
        allSentMessages={[]}
        showSentMessages={false}
        setShowSentMessages={vi.fn()}
      />
    );
    expect(getByText('Show History')).toBeTruthy();
  });

  it('shows Hide History button when visible', () => {
    const { getByText } = wrap(
      <TeacherMessageHistory
        allSentMessages={[]}
        showSentMessages={true}
        setShowSentMessages={vi.fn()}
      />
    );
    expect(getByText('Hide History')).toBeTruthy();
  });

  it('shows no sent messages text when list is empty and visible', () => {
    const { getByText } = wrap(
      <TeacherMessageHistory
        allSentMessages={[]}
        showSentMessages={true}
        setShowSentMessages={vi.fn()}
      />
    );
    expect(getByText('No sent messages yet')).toBeTruthy();
  });

  it('renders message subject when messages exist and visible', () => {
    const { getByText } = wrap(
      <TeacherMessageHistory
        allSentMessages={[makeMessage()]}
        showSentMessages={true}
        setShowSentMessages={vi.fn()}
      />
    );
    expect(getByText('Fee Reminder')).toBeTruthy();
  });

  it('shows Delivered chip for sent status', () => {
    const { getByText } = wrap(
      <TeacherMessageHistory
        allSentMessages={[makeMessage({ status: 'sent' })]}
        showSentMessages={true}
        setShowSentMessages={vi.fn()}
      />
    );
    expect(getByText('Delivered')).toBeTruthy();
  });

  it('shows Pending chip for pending status', () => {
    const { getByText } = wrap(
      <TeacherMessageHistory
        allSentMessages={[makeMessage({ status: 'pending' })]}
        showSentMessages={true}
        setShowSentMessages={vi.fn()}
      />
    );
    expect(getByText('Pending')).toBeTruthy();
  });

  it('shows Failed chip for failed status', () => {
    const { getByText } = wrap(
      <TeacherMessageHistory
        allSentMessages={[makeMessage({ status: 'failed' })]}
        showSentMessages={true}
        setShowSentMessages={vi.fn()}
      />
    );
    expect(getByText('Failed')).toBeTruthy();
  });

  it('shows a spinner instead of messages or the empty text while loading', () => {
    const { getByRole, queryByText } = wrap(
      <TeacherMessageHistory
        allSentMessages={[makeMessage()]}
        showSentMessages={true}
        setShowSentMessages={vi.fn()}
        loading={true}
      />
    );
    expect(getByRole('progressbar')).toBeInTheDocument();
    expect(queryByText('Fee Reminder')).not.toBeInTheDocument();
    expect(queryByText('No sent messages yet')).not.toBeInTheDocument();
  });
});
