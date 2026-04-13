import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => (
    <button data-testid="button" onClick={onClick} {...props}>{children}</button>
  )
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import { PracticeTestResultsView } from '@/components/exams/PracticeTestResultsView';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const formatTime = (ms: number) => {
  const secs = Math.floor(ms / 1000);
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
};

const goodResults = { correctCount: 8, totalQuestions: 10, score: 80 };
const poorResults = { correctCount: 3, totalQuestions: 10, score: 30 };
const okResults = { correctCount: 6, totalQuestions: 10, score: 60 };

describe('PracticeTestResultsView', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <PracticeTestResultsView topic="Algebra" results={goodResults} elapsedTime={120000} formatTime={formatTime} onExit={vi.fn()} />
    );
    expect(container).toBeTruthy();
  });

  it('shows "Test Complete!" heading', () => {
    const { getByText } = wrap(
      <PracticeTestResultsView topic="Algebra" results={goodResults} elapsedTime={120000} formatTime={formatTime} onExit={vi.fn()} />
    );
    expect(getByText('Test Complete!')).toBeTruthy();
  });

  it('displays the topic', () => {
    const { getByText } = wrap(
      <PracticeTestResultsView topic="Algebra" results={goodResults} elapsedTime={120000} formatTime={formatTime} onExit={vi.fn()} />
    );
    expect(getByText('Algebra')).toBeTruthy();
  });

  it('displays the score percentage', () => {
    const { getByText } = wrap(
      <PracticeTestResultsView topic="Algebra" results={goodResults} elapsedTime={120000} formatTime={formatTime} onExit={vi.fn()} />
    );
    expect(getByText('80%')).toBeTruthy();
  });

  it('displays correct count and total questions', () => {
    const { getByText } = wrap(
      <PracticeTestResultsView topic="Algebra" results={goodResults} elapsedTime={120000} formatTime={formatTime} onExit={vi.fn()} />
    );
    expect(getByText('You got 8 out of 10 questions correct')).toBeTruthy();
  });

  it('displays formatted time', () => {
    const { getByText } = wrap(
      <PracticeTestResultsView topic="Algebra" results={goodResults} elapsedTime={120000} formatTime={formatTime} onExit={vi.fn()} />
    );
    expect(getByText('Time: 2:00')).toBeTruthy();
  });

  it('shows "Excellent" badge for score >= 70', () => {
    const { getByText } = wrap(
      <PracticeTestResultsView topic="Algebra" results={goodResults} elapsedTime={60000} formatTime={formatTime} onExit={vi.fn()} />
    );
    expect(getByText('Excellent')).toBeTruthy();
  });

  it('shows "Good" badge for score between 50 and 69', () => {
    const { getByText } = wrap(
      <PracticeTestResultsView topic="Algebra" results={okResults} elapsedTime={60000} formatTime={formatTime} onExit={vi.fn()} />
    );
    expect(getByText('Good')).toBeTruthy();
  });

  it('shows "Needs Improvement" badge for score < 50', () => {
    const { getByText } = wrap(
      <PracticeTestResultsView topic="Algebra" results={poorResults} elapsedTime={60000} formatTime={formatTime} onExit={vi.fn()} />
    );
    expect(getByText('Needs Improvement')).toBeTruthy();
  });

  it('renders "Back to Tests" button', () => {
    const { getByText } = wrap(
      <PracticeTestResultsView topic="Algebra" results={goodResults} elapsedTime={60000} formatTime={formatTime} onExit={vi.fn()} />
    );
    expect(getByText('Back to Tests')).toBeTruthy();
  });

  it('calls onExit when "Back to Tests" is clicked', () => {
    const onExit = vi.fn();
    const { getByText } = wrap(
      <PracticeTestResultsView topic="Algebra" results={goodResults} elapsedTime={60000} formatTime={formatTime} onExit={onExit} />
    );
    fireEvent.click(getByText('Back to Tests'));
    expect(onExit).toHaveBeenCalledTimes(1);
  });
});
