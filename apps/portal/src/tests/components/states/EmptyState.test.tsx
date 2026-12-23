import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

import { EmptyState } from '@/components/states/EmptyState';

describe('EmptyState', () => {
  it('shows the icon, title heading and description with no action buttons by default', () => {
    render(<EmptyState icon={<span data-testid="empty-icon" />} title="No students" description="Add a student to begin." />);
    expect(screen.getByTestId('empty-icon')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'No students' })).toBeInTheDocument();
    expect(screen.getByText('Add a student to begin.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders primary and secondary actions that call their handlers', () => {
    const primary = vi.fn();
    const secondary = vi.fn();
    render(
      <EmptyState
        icon={null}
        title="No students"
        description="Add a student to begin."
        primaryAction={{ label: 'Add student', onClick: primary }}
        secondaryAction={{ label: 'Import CSV', onClick: secondary }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Add student' }));
    expect(primary).toHaveBeenCalledTimes(1);
    expect(secondary).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Import CSV' }));
    expect(secondary).toHaveBeenCalledTimes(1);
  });
});
