/**
 * Without an AuthProvider there is no principal: no version action button
 * renders and nothing throws, even when a ready capability projection that
 * admits every operation is handed in. A missing provider must never read as
 * admitted.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), post: vi.fn(), request: vi.fn() } }));

import { CapabilityProjectionProvider } from '@/components/navigation/capability-projection/useCapabilityProjection';
import {
  __resetProjectionStoreForTests,
  ensureProjection,
  readProjection,
} from '@/components/navigation/capability-projection/capabilityProjectionStore';
import {
  AssignmentEndAction, AssignmentSupersedeAction, CohortSupersedeAction,
} from '@/pages/academic/versions/AcademicTransitionActions';
import { LevelSupersedeAction, SubjectSupersedeAction } from '@/pages/settings/locale-policy/LocaleTransitionActions';
import type { AssignmentVersion, CohortVersion } from '@/lib/api/academic-versions';
import type { LocalePolicyLevelStructure, LocalePolicySubject } from '@/lib/api/locale-policy';
import { ASSIGNMENT, COHORT, LEVEL, ORG, SUBJECT, scenarios } from './version-action-fixtures';
import { emittable } from '@/tests/support/capability-stand-in';

const level: LocalePolicyLevelStructure = { ...LEVEL, status: 'current' };
const subject: LocalePolicySubject = { ...SUBJECT, status: 'active' };
const assignment: AssignmentVersion = { ...ASSIGNMENT, status: 'published' };
const cohort: CohortVersion = { ...COHORT, status: 'published' };
const actions = (
  <>
    <CohortSupersedeAction row={cohort} online />
    <AssignmentSupersedeAction row={assignment} online />
    <AssignmentEndAction row={assignment} online />
    <LevelSupersedeAction row={level} organizationId={ORG} online variants={[]} />
    <SubjectSupersedeAction row={subject} organizationId={ORG} online variants={[]} />
  </>
);

afterEach(() => {
  cleanup();
  __resetProjectionStoreForTests();
});

describe('version actions without an AuthProvider', () => {
  it('renders no version action button and does not throw', () => {
    render(actions);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('renders none even when a ready projection admitting every operation is handed in', async () => {
    ensureProjection('some-context', () => Promise.resolve({
      status: 'ready', admitted: emittable(scenarios.map((s) => s.operation)), fetchedAtMs: Date.now(),
    }));
    await waitFor(() => expect(readProjection('some-context').status).toBe('ready'));
    render(<CapabilityProjectionProvider contextKey="some-context">{actions}</CapabilityProjectionProvider>);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});
