import { readFileSync } from 'fs';
import { dirname, resolve } from 'path';
import ts = require('typescript');
import {
  evaluateWorkflowOutcomeAdmission,
  workflowDeclarationForEntry,
} from './graph-workflow-contract-policy-helper';
import { WORKFLOW_APPROVED_ATOMIC_ROWS } from './workflow-contract/workflow-contract.approved-rows';
import { PUBLISHED_WORKFLOW_CONTRACT as CONTRACT } from './workflow-contract/workflow-contract.registry';

const SRC_ROOT = resolve(__dirname, '..');
const BACKEND_ROOT = dirname(SRC_ROOT);

/** A route as Nest registers it: resolved full path plus its decorations. */

/** In-memory source scanned instead of the backend tree (positive controls). */

/**
 * Classes contributed by a spread entry (`...routes`). The spread must reach an
 * array literal through identifiers and conditional expressions, for example a
 * switch-gated route list. Every branch is inspected, so a member that cannot
 * be resolved yields undefined and fails closed.
 */

/**
 * @ApiTags values on a class or handler. A tag that is not a compile-time
 * string fails closed as an unsupported shape (FR-013 needs resolved tags).
 */

/**
 * Feature 97 FR-013 closed rule: the denylist an unapproved pilot outcome
 * measurement route would carry. Working names until the D1 semantic review
 * (O-97-2); widening or narrowing it is a reviewed spec change.
 */

/** `PilotOutcome`, `pilot_outcome` and `Pilot Outcome` all become `pilot-outcome`. */

/**
 * Applies the closed rule to resolved registrations only: a path segment, a
 * controller tag, a handler tag or a handler decorator name equal to a
 * marker. Never a substring match over file text (INV-VERIFY-024).
 */

/** Positive control for FR-013: exactly one route carries one marker. */

// Feature 51 D3 anchor (US-51.1): the primitive that turns an observed handler
// response into a contract finding keeps behavior and release evidence closed.

describe('controller contract invariants', () => {
  const REGISTER = resolve(
    BACKEND_ROOT,
    '../docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
  );

  it('BP-BLUEPRINT-0464-AC-001 admits a mutating route only when an approved atomic row names its actor and thresholds', () => {
    const register = readFileSync(REGISTER, 'utf8')
      .split('\n')
      .map((line) => line.split(','));
    for (const entry of CONTRACT.transitions) {
      const row = register.find(
        (cells) => cells[3] === entry.owning_requirement_id,
      );
      expect(row?.[2]).toBe('ATOMIC_REQUIREMENT');
      expect(row?.[8]).toBe('APPROVED_REQUIREMENT');
      expect(
        evaluateWorkflowOutcomeAdmission(
          workflowDeclarationForEntry(entry),
          WORKFLOW_APPROVED_ATOMIC_ROWS,
        ).verdict,
      ).toBe('admitted_spec_only');
      // The same route under a row that does not name its actor is refused.
      const unnamed = WORKFLOW_APPROVED_ATOMIC_ROWS.map((r) => ({
        ...r,
        actors: [],
      }));
      const refused = evaluateWorkflowOutcomeAdmission(
        workflowDeclarationForEntry(entry),
        unnamed,
      );
      expect(refused.unapproved_elements).toEqual([
        { kind: 'actor', name: entry.capability },
      ]);
    }
  });
});

// ---------------------------------------------------------------------------
// Feature 41 Test Coverage Map anchors (graph-ux-journeys D3/D4).
// ---------------------------------------------------------------------------
