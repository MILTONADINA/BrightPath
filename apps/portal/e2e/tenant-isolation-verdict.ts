/**
 * The decision half of the "unauthenticated cross-tenant student route" test,
 * split out so it can be unit-tested — an e2e assertion nobody has ever watched
 * fail is not evidence.
 *
 * INV-VERIFY-012. The original spec made TWO absence claims with no presence
 * control:
 *
 *  1. Its only `expect()` lived inside `if (stayedOnStudentPage) { … }`, with a
 *     trailing `// If redirected away, that's a pass`. Any URL change at all —
 *     an SPA crash bouncing to '/', a deleted /students/:id route, a 404
 *     catch-all — took the empty branch, and Playwright reported PASS having
 *     evaluated zero assertions.
 *  2. Even on the branch that did run, it counted
 *     `td, [class*="StudentCard"], [data-testid*="student"]` and required 0.
 *     Nothing anywhere in the suite ever demonstrated that locator matching a
 *     rendered student page, so renaming the StudentCard class pins the count
 *     at 0 forever and the assertion becomes unfalsifiable — green while a real
 *     cross-tenant read goes undetected.
 *
 * Both are structural, so both are answered structurally: every branch below
 * returns an explicit verdict (the caller asserts once, unconditionally), and
 * an absence claim is only allowed to count as evidence once the SAME locator
 * has been shown to match planted probe elements in the SAME live DOM.
 */

/**
 * The shapes a rendered student view uses. Exported so the probe control and
 * the absence count are provably the same selector.
 */
export const STUDENT_DATA_LOCATOR =
  'td, [class*="StudentCard"], [data-testid*="student"]';

/** One probe element per comma-separated clause of STUDENT_DATA_LOCATOR. */
export const STUDENT_DATA_LOCATOR_CLAUSES =
  STUDENT_DATA_LOCATOR.split(',').length;

export interface StudentRouteObservation {
  /** `location.pathname` once the SPA has settled. */
  finalPath: string;
  /** The fabricated cross-tenant student id that was navigated to. */
  studentId: string;
  /**
   * How many elements STUDENT_DATA_LOCATOR matched while one probe element per
   * clause was planted in the live DOM. Presence control for the count below.
   */
  probeMatchCount: number;
  /** How many elements STUDENT_DATA_LOCATOR matched with no probes planted. */
  studentDataCount: number;
  /** Length of the page's rendered text; 0 means a blank or crashed shell. */
  renderedTextLength: number;
}

export interface StudentRouteVerdict {
  pass: boolean;
  reason: string;
}

/**
 * Decide whether an unauthenticated visit to another tenant's student page was
 * correctly refused. Never returns "pass by default": each branch states which
 * evidence it saw.
 */
export function evaluateUnauthenticatedStudentRoute(
  observation: StudentRouteObservation,
): StudentRouteVerdict {
  const {
    finalPath,
    studentId,
    probeMatchCount,
    studentDataCount,
    renderedTextLength,
  } = observation;

  if (probeMatchCount !== STUDENT_DATA_LOCATOR_CLAUSES) {
    return {
      pass: false,
      reason:
        `Locator is not live: '${STUDENT_DATA_LOCATOR}' matched ` +
        `${probeMatchCount} of ${STUDENT_DATA_LOCATOR_CLAUSES} planted probe ` +
        `elements. A selector that cannot see a planted element cannot be ` +
        `trusted to see a leaked one, so the absence check below would be ` +
        `unfalsifiable. Update the locator to match the current student view.`,
    };
  }

  if (renderedTextLength === 0) {
    return {
      pass: false,
      reason:
        `The page rendered no text at ${finalPath}. A blank shell is a crash, ` +
        `not a refusal — it must not be counted as "no student data leaked".`,
    };
  }

  if (finalPath.includes(studentId)) {
    if (studentDataCount > 0) {
      return {
        pass: false,
        reason:
          `Student page rendered ${studentDataCount} data elements without ` +
          `auth at ${finalPath}.`,
      };
    }
    return {
      pass: true,
      reason:
        `Stayed on ${finalPath} but rendered no student data (locator ` +
        `verified live against ${probeMatchCount} probes).`,
    };
  }

  if (/^\/students\/[^/]+/.test(finalPath)) {
    return {
      pass: false,
      reason:
        `Redirected to another student route (${finalPath}) instead of away ` +
        `from student data entirely.`,
    };
  }

  return {
    pass: true,
    reason: `Redirected away from the cross-tenant student route to ${finalPath}.`,
  };
}
