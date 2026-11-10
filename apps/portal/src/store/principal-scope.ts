/**
 * FR-015 (BP-UX-PERFORMANCE-SEMANTICS-001): the in-memory Redux slices hold
 * per-principal state (offline sync queue, UI notifications). Dispatched by
 * flushClientSessionData on sign-out and on every principal change, so no
 * previous principal's queued payloads or messages survive into the next session.
 */
import { createAction } from '@reduxjs/toolkit';

export const principalScopeReset = createAction('session/principalScopeReset');
