/**
 * k6 Scenario: Grade Entry Workflow
 *
 * Simulates a teacher entering grades for 30 students:
 *   1. Login as teacher
 *   2. GET /grades/assessments (find assessments)
 *   3. POST /grades 30 times in sequence (one per student)
 *
 * Run:
 *   k6 run k6/scenarios/grade-entry.js
 */

import http from 'k6/http';
import { check, group, fail } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import {
  BASE_URL,
  TEST_USERS,
  authHeaders,
  login,
  randomUUID,
  thinkTime,
} from '../config.js';

// ---------------------------------------------------------------------------
// Custom Metrics
// ---------------------------------------------------------------------------
const assessmentsDuration = new Trend('grade_assessments_duration', true);
const gradePostDuration = new Trend('grade_post_duration', true);
const gradeErrors = new Rate('grade_error_rate');

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------
export const options = {
  stages: [
    { duration: '15s', target: 5 },
    { duration: '2m', target: 5 },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    grade_post_duration: ['p(95)<1000'],         // p95 < 1s per grade
    grade_assessments_duration: ['p(95)<2000'],
    grade_error_rate: ['rate<0.05'],
  },
};

// ---------------------------------------------------------------------------
// Default Function
// ---------------------------------------------------------------------------
export default function () {
  let token = null;

  // Step 1: Login as teacher
  group('Teacher Login', () => {
    const auth = login(TEST_USERS.teacher.email, TEST_USERS.teacher.password);

    if (!auth.accessToken) {
      gradeErrors.add(true);
      fail('Teacher login failed');
      return;
    }

    token = auth.accessToken;
    gradeErrors.add(false);
  });

  if (!token) return;

  thinkTime(0.5, 1);

  let assessmentId = null;
  let subjectId = null;
  let termId = null;

  // Step 2: Get assessments
  group('Get Assessments', () => {
    const res = http.get(`${BASE_URL}/grades/assessments`, {
      headers: authHeaders(token),
      tags: { name: 'GET /grades/assessments' },
    });

    assessmentsDuration.add(res.timings.duration);
    gradeErrors.add(res.status !== 200);

    check(res, {
      'assessments returns 200': (r) => r.status === 200,
    });

    if (res.status === 200) {
      try {
        const body = JSON.parse(res.body);
        const assessments = Array.isArray(body) ? body : body.data || [];
        if (assessments.length > 0) {
          assessmentId = assessments[0].id;
          subjectId = assessments[0].subject_id || assessments[0].subjectId;
          termId = assessments[0].term_id || assessments[0].termId;
        }
      } catch {
        // parse error
      }
    }
  });

  thinkTime(1, 2);

  // Step 3: Post 30 grades in sequence
  group('Enter 30 Grades', () => {
    for (let i = 0; i < 30; i++) {
      const payload = JSON.stringify({
        student_id: randomUUID(),
        assessment_id: assessmentId || randomUUID(),
        subject_id: subjectId || randomUUID(),
        term_id: termId || randomUUID(),
        score: Math.floor(Math.random() * 60) + 40, // 40-100
        max_score: 100,
        grade_type: 'assessment',
        comment: `Student ${i + 1} grade entry`,
        idempotency_key: randomUUID(),
      });

      const res = http.post(`${BASE_URL}/grades`, payload, {
        headers: authHeaders(token),
        tags: { name: 'POST /grades' },
      });

      gradePostDuration.add(res.timings.duration);

      // Accept 2xx or 4xx — only 5xx is infra error
      const isServerError = res.status >= 500;
      gradeErrors.add(isServerError);

      check(res, {
        'grade post does not 5xx': (r) => r.status < 500,
        'grade post < 1s': (r) => r.timings.duration < 1000,
      });

      // Small delay between entries (realistic typing)
      thinkTime(0.1, 0.3);
    }
  });

  thinkTime(2, 4);
}
