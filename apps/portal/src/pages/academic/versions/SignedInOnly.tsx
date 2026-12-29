/**
 * Renders its children only where an AuthProvider is mounted. Without one there
 * is no principal, so a version action must be absent: it must not throw, and a
 * missing provider must never read as admitted. The probe sits behind its own
 * boundary, so no error of the children is swallowed.
 */
import { Component, useCallback, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@/contexts/AuthContext';

function AuthProbe({ onPresent }: { onPresent: () => void }) {
  useAuth(); // throws without a provider
  useEffect(onPresent, [onPresent]);
  return null;
}

class ProbeBoundary extends Component<{ children: ReactNode }, { missing: boolean }> {
  state = { missing: false };

  static getDerivedStateFromError() {
    return { missing: true };
  }

  render() {
    return this.state.missing ? null : this.props.children;
  }
}

export function SignedInOnly({ children }: { children: ReactNode }) {
  const [present, setPresent] = useState(false);
  const mark = useCallback(() => setPresent(true), []);
  return (
    <>
      <ProbeBoundary>
        <AuthProbe onPresent={mark} />
      </ProbeBoundary>
      {present && children}
    </>
  );
}
