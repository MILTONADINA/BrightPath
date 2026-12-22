import type { ReactNode } from 'react';
import { fireEvent, render, screen, type RenderResult } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';
import { UnsavedInputGuardProvider } from '@/components/unsaved-input/UnsavedInputGuardProvider';
import type { GradeReviewQueueItem } from '@/lib/api/academic-publication/grade-reviews';

export function mountGuarded(form: ReactNode, path = '/edit', initial = '/edit'): RenderResult {
  return render(
    <ThemeProvider theme={lightTheme}>
      <MemoryRouter initialEntries={[initial]}>
        <UnsavedInputGuardProvider>
          <Routes>
            <Route path={path} element={<>{form}<Link to="/away">Leave editor</Link></>} />
            <Route path="/away" element={<p>Destination</p>} />
          </Routes>
        </UnsavedInputGuardProvider>
      </MemoryRouter>
    </ThemeProvider>,
  );
}

export function unloadPrevented() {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

export function leaveEditor() {
  fireEvent.click(screen.getByRole('link', { name: 'Leave editor' }));
}

export const reviewItem: GradeReviewQueueItem = {
  learner_name: 'Test learner',
  actor_is_preparer: false,
  reviews: [],
  version: {
    id: 'version-1', assessment_id: 'assessment-1', learner_id: 'learner-1',
    version: 1, state: 'SUBMITTED', source: 'ENTRY', value: '40',
    value_status: 'ENTERED', max_value: '100', base_version: null,
    supersedes_version_id: null, correction_of_version_id: null, appeal_id: null,
    reason: null, acted_by: 'author-1', acted_at: '2026-12-21T10:00:00Z',
  },
};
