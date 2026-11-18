/**
 * US-69.2: the quiz route mounts the needs-a-connection state for the quiz id
 * in the URL. Continue online does not start a timer.
 */
import { describe, expect, it, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import QuizNeedsConnectionPage from './QuizNeedsConnectionPage';
import { setOnline } from '@/tests/components/lms-offline/lms-offline-test-utils';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/student/lms/quizzes/:quizId" element={<QuizNeedsConnectionPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('US-69.2 quiz needs a connection', () => {
  beforeEach(() => setOnline(true, false));

  it('US-69.2 shows the needs-a-connection state for the route quiz id and starts no timer', () => {
    renderAt('/student/lms/quizzes/quiz-42');
    const page = screen.getByTestId('quiz-needs-connection-page');
    expect(page).toHaveAttribute('data-quiz-id', 'quiz-42');
    expect(screen.getByTestId('quiz-offline-unavailable')).toHaveTextContent(/needs a connection/i);
    expect(screen.queryByTestId('quiz-online-recovery')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /continue online/i }));
    expect(screen.getByTestId('quiz-online-recovery')).toHaveTextContent(/no timer starts/i);
  });
});
