/**
 * k6 Scenario: Full Load Test — Combined Weighted Scenarios
 *
 * Ramp-up / sustain / ramp-down with a realistic traffic mix:
 *   - 30% health checks (lightweight, monitoring-like)
 *   - 25% attendance marking (high-frequency morning workflow)
 *   - 20% grade entry (teacher workflow)
 *   - 15% finance dashboard (admin workflow)
 *   - 10% auth flow (login/token refresh)
 *
 * Run:
 *   k6 run k6/scenarios/full-load.js
 *   k6 run -e BASE_URL=https://brightpath-backend-delta.vercel.app/api/v1 k6/scenarios/full-load.js
 */

import http from 'k6/http';
import { check, group, fail } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import {
  BASE_URL,
  COMMON_HEADERS,
  TEST_USERS,
  authHeaders,
  login,
  randomUUID,
  thinkTime,
} from '../config.js';

// ---------------------------------------------------------------------------
// Custom Metrics
// ---------------------------------------------------------------------------
const overallErrors = new Rate('overall_error_rate');
const scenarioDuration = new Trend('scenario_duration', true);

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------
export const options = {
  stages: [
    { duration: '2m', target: 50 },   // ramp up: 0 -> 50 VUs over 2 min
    { duration: '5m', target: 50 },   // sustained: 50 VUs for 5 min
    { duration: '1m', target: 0 },    // ramp down: 50 -> 0 over 1 min
  ],
  thresholds: {
    http_req_duration: ['p(95)<3000'],     // p95 < 3s overall
    overall_error_rate: ['rate<0.05'],     // error rate < 5%
    scenario_duration: ['p(95)<5000'],     // full scenario p95 < 5s
  },
};

// ---------------------------------------------------------------------------
// Scenario Weights
// ---------------------------------------------------------------------------
const SCENARIOS = [
  { name: 'health',     weight: 30, fn: scenarioHealth },
  { name: 'attendance', weight: 25, fn: scenarioAttendance },
  { name: 'grades',     weight: 20, fn: scenarioGrades },
  { name: 'finance',    weight: 15, fn: scenarioFinance },
  { name: 'auth',       weight: 10, fn: scenarioAuth },
];

// Build cumulative weight array for selection
const totalWeight = SCENARIOS.reduce((sum, s) => sum + s.weight, 0);

function pickScenario() {
  const roll = Math.random() * totalWeight;
  let cumulative = 0;
  for (const scenario of SCENARIOS) {
    cumulative += scenario.weight;
    if (roll < cumulative) return scenario;
  }
  return SCENARIOS[SCENARIOS.length - 1];
}

// ---------------------------------------------------------------------------
// Default Function
// ---------------------------------------------------------------------------
export default function () {
  const scenario = pickScenario();
  const start = Date.now();

  scenario.fn();

  scenarioDuration.add(Date.now() - start);
  thinkTime(1, 3);
}

// ---------------------------------------------------------------------------
// Scenario: Health Check
// ---------------------------------------------------------------------------
function scenarioHealth() {
  group('Full Load — Health', () => {
    const res = http.get(`${BASE_URL}/health`, {
      headers: COMMON_HEADERS,
      tags: { name: 'GET /health' },
    });

    overallErrors.add(res.status !== 200);

    check(res, {
      'health 200': (r) => r.status === 200,
    });
  });
}

// ---------------------------------------------------------------------------
// Scenario: Auth Flow
// ---------------------------------------------------------------------------
function scenarioAuth() {
  group('Full Load — Auth', () => {
    const auth = login(TEST_USERS.admin.email, TEST_USERS.admin.password);
    overallErrors.add(!auth.accessToken);

    if (!auth.accessToken) return;

    const res = http.get(`${BASE_URL}/auth/roles`, {
      headers: authHeaders(auth.accessToken),
      tags: { name: 'GET /auth/roles' },
    });

    overallErrors.add(res.status >= 500);

    check(res, {
      'auth roles ok': (r) => r.status < 500,
    });
  });
}

// ---------------------------------------------------------------------------
// Scenario: Attendance Marking
// ---------------------------------------------------------------------------
function scenarioAttendance() {
  group('Full Load — Attendance', () => {
    const auth = login(TEST_USERS.teacher.email, TEST_USERS.teacher.password);
    overallErrors.add(!auth.accessToken);

    if (!auth.accessToken) return;

    // Get classes
    const classesRes = http.get(`${BASE_URL}/classes`, {
      headers: authHeaders(auth.accessToken),
      tags: { name: 'GET /classes' },
    });
    overallErrors.add(classesRes.status >= 500);

    thinkTime(0.3, 0.8);

    // Bulk attendance
    const today = new Date().toISOString().split('T')[0];
    const entries = [];
    for (let i = 0; i < 30; i++) {
      entries.push({
        student_id: randomUUID(),
        date: today,
        status: ['present', 'present', 'present', 'absent', 'late'][
          Math.floor(Math.random() * 5)
        ],
        class_id: randomUUID(),
      });
    }

    const bulkRes = http.post(
      `${BASE_URL}/attendance/records/bulk`,
      JSON.stringify({ records: entries, idempotency_key: randomUUID() }),
      {
        headers: authHeaders(auth.accessToken),
        tags: { name: 'POST /attendance/records/bulk' },
      },
    );

    overallErrors.add(bulkRes.status >= 500);

    check(bulkRes, {
      'attendance bulk ok': (r) => r.status < 500,
    });
  });
}

// ---------------------------------------------------------------------------
// Scenario: Grade Entry
// ---------------------------------------------------------------------------
function scenarioGrades() {
  group('Full Load — Grades', () => {
    const auth = login(TEST_USERS.teacher.email, TEST_USERS.teacher.password);
    overallErrors.add(!auth.accessToken);

    if (!auth.accessToken) return;

    // Get assessments
    const assessRes = http.get(`${BASE_URL}/grades/assessments`, {
      headers: authHeaders(auth.accessToken),
      tags: { name: 'GET /grades/assessments' },
    });
    overallErrors.add(assessRes.status >= 500);

    thinkTime(0.3, 0.8);

    // Post a batch of 5 grades (lighter than the dedicated scenario)
    for (let i = 0; i < 5; i++) {
      const gradeRes = http.post(
        `${BASE_URL}/grades`,
        JSON.stringify({
          student_id: randomUUID(),
          assessment_id: randomUUID(),
          subject_id: randomUUID(),
          term_id: randomUUID(),
          score: Math.floor(Math.random() * 60) + 40,
          max_score: 100,
          grade_type: 'assessment',
          idempotency_key: randomUUID(),
        }),
        {
          headers: authHeaders(auth.accessToken),
          tags: { name: 'POST /grades' },
        },
      );

      overallErrors.add(gradeRes.status >= 500);
    }
  });
}

// ---------------------------------------------------------------------------
// Scenario: Finance Dashboard
// ---------------------------------------------------------------------------
function scenarioFinance() {
  group('Full Load — Finance', () => {
    const auth = login(TEST_USERS.admin.email, TEST_USERS.admin.password);
    overallErrors.add(!auth.accessToken);

    if (!auth.accessToken) return;

    const headers = authHeaders(auth.accessToken);

    // Payments list
    const paymentsRes = http.get(`${BASE_URL}/finance/payments?page=1&limit=20`, {
      headers,
      tags: { name: 'GET /finance/payments' },
    });
    overallErrors.add(paymentsRes.status >= 500);

    thinkTime(0.3, 0.5);

    // Invoices list
    const invoicesRes = http.get(`${BASE_URL}/finance/invoices?page=1&limit=20`, {
      headers,
      tags: { name: 'GET /finance/invoices' },
    });
    overallErrors.add(invoicesRes.status >= 500);

    thinkTime(0.3, 0.5);

    // Finance stats
    const statsRes = http.get(`${BASE_URL}/finance/stats`, {
      headers,
      tags: { name: 'GET /finance/stats' },
    });
    overallErrors.add(statsRes.status >= 500);

    check(statsRes, {
      'finance stats ok': (r) => r.status < 500,
    });
  });
}
