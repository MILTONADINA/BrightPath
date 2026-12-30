import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { TeacherAssessmentsStatCards } from '@/pages/teacher/TeacherAssessmentsStatCards';

const valueFor = (title: string) => screen.getByRole('heading', { level: 3, name: title }).parentElement?.nextElementSibling;

describe('TeacherAssessmentsStatCards', () => {
  it('shows each count under its own card title', () => {
    render(<TeacherAssessmentsStatCards totalAssessments={12} draftCount={3} publishedCount={9} coursesCount={4} />);
    expect(valueFor('Total Assessments')).toHaveTextContent('12');
    expect(valueFor('Draft')).toHaveTextContent('3');
    expect(valueFor('Published')).toHaveTextContent('9');
    expect(valueFor('Courses')).toHaveTextContent('4');
  });

  it('shows zero counts as 0 rather than blank', () => {
    render(<TeacherAssessmentsStatCards totalAssessments={0} draftCount={0} publishedCount={0} coursesCount={0} />);
    for (const title of ['Total Assessments', 'Draft', 'Published', 'Courses']) {
      expect(valueFor(title)).toHaveTextContent('0');
    }
  });
});
