import type { ReactNode } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { UnsavedInputGuardProvider } from '@/components/unsaved-input/UnsavedInputGuardProvider';

export const LEAVE_PROBE_NAME = 'Leave for another page';
export const ELSEWHERE_TEXT = 'Elsewhere page';

/**
 * Renders a screen under the real unsaved-input provider, beside a link to another
 * route. Clicking the probe is in-app navigation away from the screen, so it is the
 * same guard path a sidebar or back link takes. `path` may carry a query string.
 */
export function renderWithLeaveProbe(screen: ReactNode, path = '/screen'): RenderResult {
  const routePath = new URL(path, 'http://portal.test').pathname;
  return render(
    <MemoryRouter initialEntries={[path]}>
      <UnsavedInputGuardProvider>
        <Routes>
          <Route
            path={routePath}
            element={
              <>
                {screen}
                <Link to="/elsewhere">{LEAVE_PROBE_NAME}</Link>
              </>
            }
          />
          <Route path="/elsewhere" element={<p>{ELSEWHERE_TEXT}</p>} />
        </Routes>
      </UnsavedInputGuardProvider>
    </MemoryRouter>
  );
}
