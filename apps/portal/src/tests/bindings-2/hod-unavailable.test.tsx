import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import MeanScoresDashboard from '@/pages/hod/MeanScoresDashboard';

function mountScreen() {
  return render(
    <MemoryRouter initialEntries={['/hod/mean-scores']}>
      <main aria-label="Department analytics">
        <Routes>
          <Route path="/hod/mean-scores" element={<MeanScoresDashboard />} />
          <Route path="/hod/dashboard" element={<h1>Department dashboard</h1>} />
        </Routes>
      </main>
    </MemoryRouter>,
  );
}

describe('actual routed HOD mean-score unavailable screen', () => {
  it('has an axe-clean explicit refusal without fabricated metrics or resource inputs', async () => {
    const { container } = mountScreen();
    expect(screen.getByRole('alert')).toHaveTextContent('Not available');
    expect(screen.queryByText('0.0%')).not.toBeInTheDocument();
    expect(screen.queryByText('No mean scores')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('allows keyboard escape to the existing department dashboard without recompute', async () => {
    const user = userEvent.setup();
    mountScreen();
    await user.tab();
    expect(screen.getByRole('link', { name: 'Back to department dashboard' })).toHaveFocus();
    expect(screen.queryByRole('button', { name: /recompute/i })).not.toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('heading', { name: 'Department dashboard' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
