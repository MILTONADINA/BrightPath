import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { ConflictDetector } from '@/components/timetable/ConflictDetector';

describe('ConflictDetector', () => {
  it('renders the Timetable Conflicts card heading and its purpose description', () => {
    render(<ConflictDetector />);
    expect(screen.getByText('Timetable Conflicts')).toBeInTheDocument();
    expect(screen.getByText('Detected scheduling issues that need resolution')).toBeInTheDocument();
  });
});
