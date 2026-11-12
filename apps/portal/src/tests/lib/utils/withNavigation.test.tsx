import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import React from 'react';
import { withNavigation } from '@/lib/utils/withNavigation';
import type { WithNavigationProps } from '@/lib/utils/withNavigation';

interface LabelProps {
  label: string;
}

type TestProps = LabelProps & WithNavigationProps;

// A simple class-like component (functional) that renders the label
const BaseComponent: React.FC<TestProps> = ({ label, navigate }) => (
  <button onClick={() => navigate('/test')}>{label}</button>
);

const WrappedComponent = withNavigation<LabelProps>(BaseComponent);

describe('withNavigation HOC', () => {
  it('renders the wrapped component', () => {
    render(
      <MemoryRouter>
        <WrappedComponent label="Click me" />
      </MemoryRouter>
    );
    expect(screen.getByText('Click me')).toBeInTheDocument();
  });

  it('injects a navigate function as a prop', () => {
    let capturedNavigate: unknown;
    const Spy: React.FC<TestProps> = ({ navigate }) => {
      capturedNavigate = navigate;
      return <div>spy</div>;
    };
    const WrappedSpy = withNavigation<LabelProps>(Spy);

    render(
      <MemoryRouter>
        <WrappedSpy label="spy" />
      </MemoryRouter>
    );

    expect(typeof capturedNavigate).toBe('function');
  });

  it('passes through non-navigate props', () => {
    render(
      <MemoryRouter>
        <WrappedComponent label="PassedLabel" />
      </MemoryRouter>
    );
    expect(screen.getByText('PassedLabel')).toBeInTheDocument();
  });

  it('calls navigate when button is clicked', async () => {
    const { getByRole } = render(
      <MemoryRouter initialEntries={['/']}>
        <WrappedComponent label="Go" />
      </MemoryRouter>
    );
    // navigate is from react-router - clicking should not throw
    expect(() => getByRole('button').click()).not.toThrow();
  });

  it('HOC returns a function component', () => {
    expect(typeof WrappedComponent).toBe('function');
  });

  it('HOC can wrap multiple distinct base components independently', () => {
    const CompA: React.FC<TestProps> = ({ label }) => <span>{`A:${label}`}</span>;
    const CompB: React.FC<TestProps> = ({ label }) => <span>{`B:${label}`}</span>;
    const WrappedA = withNavigation<LabelProps>(CompA);
    const WrappedB = withNavigation<LabelProps>(CompB);

    render(
      <MemoryRouter>
        <WrappedA label="one" />
        <WrappedB label="two" />
      </MemoryRouter>
    );

    expect(screen.getByText('A:one')).toBeInTheDocument();
    expect(screen.getByText('B:two')).toBeInTheDocument();
  });
});
