import { describe, it, expect } from 'vitest';
import { render } from '../utils/test-utils';
import { StatCard } from '@/components/shared/StatCard';
import { Users } from 'lucide-react';

describe('StatCard', () => {
  it('renders with title and value', () => {
    const { getByText } = render(
      <StatCard
        title="Total Students"
        value={850}
        icon={Users}
      />
    );

    expect(getByText('Total Students')).toBeDefined();
    expect(getByText('850')).toBeDefined();
  });
});
