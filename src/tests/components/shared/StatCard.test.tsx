import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { ChakraProvider } from '@chakra-ui/react';
import { StatCard } from '@/components/shared/StatCard';
import { Users } from 'lucide-react';

// Wrapper for ChakraProvider (Chakra v2 compatible)
const renderWithChakra = (component: React.ReactElement) => {
  return render(
    <ChakraProvider>{component}</ChakraProvider>
  );
};

describe('StatCard Component', () => {
  it('should render stat card with title and value', () => {
    const { container } = renderWithChakra(
      <StatCard title="Total Students" value="150" icon={Users} />
    );
    expect(container.textContent).toContain('Total Students');
    expect(container.textContent).toContain('150');
  });

  it('should render stat card with icon', () => {
    const { container } = renderWithChakra(
      <StatCard
        title="Total Students"
        value="150"
        icon={Users}
      />
    );
    expect(container.querySelector('svg')).toBeDefined();
  });

  it('should render stat card with trend', () => {
    const { container } = renderWithChakra(
      <StatCard
        title="Total Students"
        value="150"
        icon={Users}
        trend={{ value: 12, isPositive: true }}
      />
    );
    expect(container.textContent).toContain('12');
  });

  it('should render stat card with description', () => {
    const { container } = renderWithChakra(
      <StatCard
        title="Total Students"
        value="150"
        icon={Users}
        description="Active students this term"
      />
    );
    expect(container.textContent).toContain('Active students this term');
  });

  it('should show positive trend indicator', () => {
    const { container } = renderWithChakra(
      <StatCard
        title="Total Students"
        value="150"
        icon={Users}
        trend={{ value: 12, isPositive: true }}
      />
    );
    expect(container.textContent).toContain('↑');
  });

  it('should show negative trend indicator', () => {
    const { container } = renderWithChakra(
      <StatCard
        title="Total Students"
        value="150"
        icon={Users}
        trend={{ value: 5, isPositive: false }}
      />
    );
    expect(container.textContent).toContain('↓');
  });
});
