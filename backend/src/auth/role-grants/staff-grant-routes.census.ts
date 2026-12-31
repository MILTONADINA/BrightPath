import type { HttpException } from '@nestjs/common';
import { quizListRefused } from '../../assessments/lms-quiz-journey.helper';
import {
  quizCreateDenied,
  quizNotFound,
} from '../../assessments/lms-quiz-model.helper';
import { schoolNotFound } from '../authorization-snapshot.helper';
import { assignmentCapabilityDenied } from '../../lms/lms-assignment-model-capability.guard';
import { refuseProducer } from '../../tvet/competency/tvet-producer-named.guard';
import type { StaffGrantDeclaration } from './staff-grant-route';
import type { PathSchool } from './staff-route-schools';

/** What decides the act once the role gate admits on the staff grant. */
export type StaffGrantRouteCheck = {
  /** The route's own answer to a caller it does not admit. */
  refuse: () => HttpException;
} & (
  | /** The capability guard reads it from the handler. */
    {
      capability: string;
      checkedBy: 'guard';
    } /** The service checks it after loading the record. */
  | { capability: string; checkedBy: 'service' }
  /** No capability: membership of the path school admits, the service checks the nomination. */
  | { checkedBy: 'membership' }
  /** No capability: the school's nomination for this family, asked by the nomination guard. */
  | { family: string; checkedBy: 'nomination' }
  /** No capability: the spec row rests on a relationship, named here. */
  | { relationship: string; checkedBy: 'relationship' }
);

/**
 * Feature 30 FR-073: every route that declares the staff grant admission, with
 * what decides it. The route suites show the refusal without it.
 */
export const STAFF_GRANT_ROUTES: Readonly<
  Record<string, StaffGrantRouteCheck>
> = {
  'GET /api/v1/lms/quizzes': {
    relationship:
      'a live staff member of the school with a live teaching assignment (feature 70 FR-003a)',
    checkedBy: 'relationship',
    refuse: quizListRefused,
  },
  'GET /api/v1/lms/assignments/:id/lateness': {
    capability: 'lms.assignment.lateness.read',
    checkedBy: 'guard',
    refuse: assignmentCapabilityDenied,
  },
  'POST /api/v1/lms/assignments/:id/lateness/:factId/consequence': {
    capability: 'lms.assignment.lateness.decide',
    checkedBy: 'guard',
    refuse: assignmentCapabilityDenied,
  },
  'POST /api/v1/lms/assignments/:id/publish': {
    capability: 'lms.assignment.publish',
    checkedBy: 'guard',
    refuse: assignmentCapabilityDenied,
  },
  'POST /api/v1/lms/assignments/:id/extensions': {
    capability: 'lms.assignment.extend',
    checkedBy: 'guard',
    refuse: assignmentCapabilityDenied,
  },
  'GET /api/v1/lms/quizzes/:id/attempts': {
    capability: 'lms.quiz.attempts_read',
    checkedBy: 'service',
    refuse: schoolNotFound,
  },
  'POST /api/v1/lms/quizzes/:id/publish': {
    capability: 'lms.quiz.publish',
    checkedBy: 'service',
    refuse: schoolNotFound,
  },
  'POST /api/v1/lms/attempts/:id/extensions': {
    capability: 'lms.attempt.extend',
    checkedBy: 'service',
    refuse: schoolNotFound,
  },
  'POST /api/v1/lms/attempts/:id/reconcile': {
    capability: 'lms.attempt.reconcile',
    checkedBy: 'service',
    refuse: schoolNotFound,
  },
  'POST /api/v1/lms/quizzes': {
    capability: 'lms.quiz.author',
    checkedBy: 'service',
    refuse: quizCreateDenied,
  },
  'PATCH /api/v1/lms/quizzes/:id': {
    capability: 'lms.quiz.author',
    checkedBy: 'service',
    refuse: quizNotFound,
  },
  'PUT /api/v1/lms/quizzes/:id/policies': {
    capability: 'lms.quiz.author',
    checkedBy: 'service',
    refuse: quizNotFound,
  },
  'POST /api/v1/lms/quizzes/:id/questions': {
    capability: 'lms.quiz.author',
    checkedBy: 'service',
    refuse: quizNotFound,
  },
  'PUT /api/v1/lms/quizzes/:id/questions/order': {
    capability: 'lms.quiz.author',
    checkedBy: 'service',
    refuse: quizNotFound,
  },
  // Wave c2 assignments (J122, J123, J164): membership of the path school admits
  // an invited staff member who holds no role label; the service checks the
  // school-named approver. Ledger BM-152; review
  // merge-receipts/verifier-wave-c2-assignment-routes-4f2da8d1dd.json;
  // supervisor ruling 2026-12-23, owner confirms before main.
  'POST /api/v1/boarding/schools/:schoolId/welfare-assignments/decisions': {
    checkedBy: 'membership',
    refuse: schoolNotFound,
  },
  'GET /api/v1/boarding/schools/:schoolId/welfare-assignments': {
    checkedBy: 'membership',
    refuse: schoolNotFound,
  },
  'POST /api/v1/boarding/schools/:schoolId/placement-assignments/decisions': {
    checkedBy: 'membership',
    refuse: schoolNotFound,
  },
  'GET /api/v1/boarding/schools/:schoolId/placement-assignments': {
    checkedBy: 'membership',
    refuse: schoolNotFound,
  },
  'POST /api/v1/staff/schools/:schoolId/hr-assignments/decisions': {
    checkedBy: 'membership',
    refuse: schoolNotFound,
  },
  'GET /api/v1/staff/schools/:schoolId/hr-assignments': {
    checkedBy: 'membership',
    refuse: schoolNotFound,
  },
  'POST /api/v1/tvet/competency-rule-requests': {
    family: 'competency_rule_versions',
    checkedBy: 'nomination',
    refuse: refuseProducer,
  },
  'GET /api/v1/tvet/competency-rule-requests': {
    family: 'competency_rule_versions',
    checkedBy: 'nomination',
    refuse: refuseProducer,
  },
  'POST /api/v1/tvet/competency-rule-requests/:requestId/review': {
    family: 'competency_rule_versions',
    checkedBy: 'nomination',
    refuse: refuseProducer,
  },
  'GET /api/v1/tvet/competency-rule-publications': {
    family: 'competency_rule_versions',
    checkedBy: 'nomination',
    refuse: refuseProducer,
  },
  'GET /api/v1/tvet/competency-rule-choices': {
    family: 'competency_rule_versions',
    checkedBy: 'nomination',
    refuse: refuseProducer,
  },
  'POST /api/v1/tvet/outcome-invalidation-requests': {
    family: 'competency_outcome_invalidations',
    checkedBy: 'nomination',
    refuse: refuseProducer,
  },
  'GET /api/v1/tvet/outcome-invalidation-requests': {
    family: 'competency_outcome_invalidations',
    checkedBy: 'nomination',
    refuse: refuseProducer,
  },
  'POST /api/v1/tvet/outcome-invalidation-requests/:requestId/review': {
    family: 'competency_outcome_invalidations',
    checkedBy: 'nomination',
    refuse: refuseProducer,
  },
  'GET /api/v1/tvet/outcome-invalidations/:invalidationId': {
    family: 'competency_outcome_invalidations',
    checkedBy: 'nomination',
    refuse: refuseProducer,
  },
  'POST /api/v1/tvet/outcome-invalidations/:invalidationId/reviews': {
    family: 'competency_outcome_invalidations',
    checkedBy: 'nomination',
    refuse: refuseProducer,
  },
  'GET /api/v1/tvet/outcome-invalidation-requests/:requestId/voided-results': {
    family: 'competency_outcome_invalidations',
    checkedBy: 'nomination',
    refuse: refuseProducer,
  },
  'GET /api/v1/tvet/outcome-invalidation-choices': {
    family: 'competency_outcome_invalidations',
    checkedBy: 'nomination',
    refuse: refuseProducer,
  },
};

/**
 * A membership route proves membership of the school in its own path, so its
 * lookup must be `pathSchool` of a parameter the path carries. Answers the
 * bindings that break that.
 */
export function membershipLookupProblems(
  routes: readonly (Pick<StaffGrantDeclaration, 'school'> & {
    binding: string;
  })[],
  table: Readonly<Record<string, StaffGrantRouteCheck>>,
): string[] {
  return routes
    .filter((route) => table[route.binding]?.checkedBy === 'membership')
    .filter((route) => {
      const { pathParam } = route.school as Partial<PathSchool>;
      return !pathParam || !route.binding.includes(`/:${pathParam}`);
    })
    .map((route) => route.binding);
}
