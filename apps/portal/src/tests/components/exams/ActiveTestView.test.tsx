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
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...props}>{children}</button>
  )
}));

vi.mock('@/components/ui/radio-group', () => ({
  RadioGroup: ({ children, onValueChange, value, ...props }: any) => (
    <div data-testid="radiogroup" data-value={value} {...props}>{children}</div>
  ),
  RadioGroupItem: ({ value, id, ...props }: any) => (
    <input type="radio" data-testid="radiogroupitem" value={value} id={id} {...props} />
  )
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => <div data-testid="progress" data-value={value} {...props} />
}));

import { ActiveTestView } from '@/components/exams/ActiveTestView';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockQuestion = {
  id: 'q1',
  question: 'What is 2 + 2?',
  options: ['3', '4', '5', '6'],
  correct_answer: 1
};

const mockProps = {
  topic: 'Mathematics Practice',
  currentQuestion: mockQuestion,
  currentQuestionIndex: 0,
  totalQuestions: 5,
  progress: 20,
  elapsedTime: 60000,
  formatTime: (ms: number) => `${Math.floor(ms / 60000)}:00`,
  answers: {},
  onSelectAnswer: vi.fn(),
  onPrevious: vi.fn(),
  onNext: vi.fn(),
  onExit: vi.fn()
};

describe('ActiveTestView', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ActiveTestView {...mockProps} />);
    expect(container).toBeTruthy();
  });

  it('renders the topic', () => {
    const { getByText } = wrap(<ActiveTestView {...mockProps} />);
    expect(getByText('Mathematics Practice')).toBeTruthy();
  });

  it('renders question text', () => {
    const { getByText } = wrap(<ActiveTestView {...mockProps} />);
    expect(getByText('What is 2 + 2?')).toBeTruthy();
  });

  it('renders answer options', () => {
    const { getAllByTestId } = wrap(<ActiveTestView {...mockProps} />);
    expect(getAllByTestId('radiogroupitem').length).toBe(4);
  });

  it('renders question counter', () => {
    const { getByText } = wrap(<ActiveTestView {...mockProps} />);
    expect(getByText('Question 1 of 5')).toBeTruthy();
  });

  it('renders formatted elapsed time', () => {
    const { getByText } = wrap(<ActiveTestView {...mockProps} />);
    expect(getByText('1:00')).toBeTruthy();
  });

  it('renders Exit Test button', () => {
    const { getByText } = wrap(<ActiveTestView {...mockProps} />);
    expect(getByText('Exit Test')).toBeTruthy();
  });

  it('calls onExit when Exit Test is clicked', () => {
    const onExit = vi.fn();
    const { getByText } = wrap(<ActiveTestView {...mockProps} onExit={onExit} />);
    fireEvent.click(getByText('Exit Test'));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('Previous button is disabled on first question', () => {
    const { getAllByTestId } = wrap(<ActiveTestView {...mockProps} currentQuestionIndex={0} />);
    const prevBtn = getAllByTestId('button').find(b => b.getAttribute('aria-label') === 'Go to previous question');
    expect(prevBtn).toHaveProperty('disabled', true);
  });

  it('shows "Submit Test" on last question', () => {
    const { getByText } = wrap(
      <ActiveTestView
        {...mockProps}
        currentQuestionIndex={4}
        totalQuestions={5}
        answers={{ q1: 1 }}
      />
    );
    expect(getByText('Submit Test')).toBeTruthy();
  });

  it('Next button is disabled when no answer selected', () => {
    const { getAllByTestId } = wrap(<ActiveTestView {...mockProps} answers={{}} />);
    const nextBtn = getAllByTestId('button').find(b => b.getAttribute('aria-label') === 'Go to next question');
    expect(nextBtn).toHaveProperty('disabled', true);
  });
});
