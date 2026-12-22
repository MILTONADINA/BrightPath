import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { LMSStatsCards } from '@/pages/teacher/LMSStatsCards';

const cardText = (label: string) => screen.getByText(label).parentElement?.parentElement?.textContent;

describe('LMSStatsCards', () => {
  it('shows assignments, pending grading, forums and materials counts from stats', () => {
    render(
      <LMSStatsCards
        stats={{ totalAssignments: 12, pendingSubmissions: 4, gradedSubmissions: 8, totalForums: 3, totalMaterials: 27, recentActivity: 9 }}
      />,
    );
    expect(cardText('Assignments')).toBe('Assignments12');
    expect(cardText('Pending Grading')).toBe('Pending Grading4');
    expect(cardText('Discussion Forums')).toBe('Discussion Forums3');
    expect(cardText('Course Materials')).toBe('Course Materials27');
  });
});
