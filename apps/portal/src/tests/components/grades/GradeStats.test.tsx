import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { GradeStats } from '@/components/grades/GradeStats';

const valueOf = (label: string) =>
  screen.getByText(label).parentElement?.nextElementSibling?.textContent;

describe('GradeStats', () => {
  it('shows each figure under its label with the average to one decimal', () => {
    render(<GradeStats totalMarks={100} passingMarks={50} average={67.25} passed={12} failed={3} />);
    expect(valueOf('Total Marks')).toBe('100');
    expect(valueOf('Passing Marks')).toBe('50');
    expect(valueOf('Average Score')).toBe('67.3');
    expect(valueOf('Passed')).toBe('12');
    expect(valueOf('Failed')).toBe('3');
  });

  it('falls back to N/A and zeros when stats are not yet available', () => {
    render(<GradeStats totalMarks={100} passingMarks={null} average={undefined} passed={undefined} failed={undefined} />);
    expect(valueOf('Passing Marks')).toBe('N/A');
    expect(valueOf('Average Score')).toBe('0');
    expect(valueOf('Passed')).toBe('0');
    expect(valueOf('Failed')).toBe('0');
  });
});
