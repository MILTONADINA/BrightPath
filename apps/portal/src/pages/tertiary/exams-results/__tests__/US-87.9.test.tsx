/**
 * US-87.9 Custody, identity and recovery are specified per assessment mode
 * (BP-BLUEPRINT-0572-AC-001, BP-BLUEPRINT-0574-AC-001). Written, not run
 * (owner order 2026-11-10).
 */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const get = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: (...a: unknown[]) => get(...a), post: vi.fn() } }));

import CustodyPage from '../CustodyPage';
import { incidentStatusLabel } from '../CustodyIntegrityTab.helpers';
import { toTertiaryExamError } from '@/lib/api/tertiary-exams-results';

describe('US-87.9 custody and integrity', () => {
  it('a suspicion is never shown as a finding', () => {
    expect(incidentStatusLabel('suspected')).toBe('Suspicion under review (not a finding)');
    expect(incidentStatusLabel('denied')).toBe('Substitution refused');
    expect(incidentStatusLabel('proven')).toBe('Status not recognised');
  });

  it('states that paper custody never stands in for digital assessment', () => {
    render(<CustodyPage />);
    expect(screen.getByText(/Paper custody never stands in for a digital/)).toBeInTheDocument();
  });

  it('integrity incidents sit in a restricted tab', () => {
    render(<CustodyPage />);
    fireEvent.click(screen.getByRole('tab', { name: /Integrity incidents \(restricted\)/ }));
    expect(screen.getByText(/A suspicion is not a finding/)).toBeInTheDocument();
  });

  it('per-mode profiles explain that a mode without its own profile is refused', () => {
    render(<CustodyPage />);
    fireEvent.click(screen.getByRole('tab', { name: 'Mode profiles' }));
    expect(screen.getByText(/without its own profile is refused/)).toBeInTheDocument();
  });

  it('maps POLICY.MISSING and a 403 deny to typed, non-disclosing errors with correlation id', () => {
    const policy = toTertiaryExamError(
      Object.assign(new Error('x'), {
        isAxiosError: true,
        response: { status: 409, data: { error: { code: 'POLICY.MISSING', message: 'No profile' } }, headers: { 'x-request-id': 'r-1' } },
      }),
    );
    expect(policy.kind).toBe('policy_missing');
    expect(policy.correlationId).toBe('r-1');
    const denied = toTertiaryExamError(
      Object.assign(new Error('x'), {
        isAxiosError: true,
        response: { status: 403, data: { error: { code: 'FORBIDDEN', message: 'slot 123 exists' } }, headers: {} },
      }),
    );
    expect(denied.kind).toBe('denied');
    expect(denied.message).not.toContain('123');
  });
});
