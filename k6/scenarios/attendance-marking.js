/**
 * k6 Scenario: Teacher Attendance Workflow
 *
 * Simulates a teacher marking attendance for a class of 30 students:
 *   1. Login as teacher
 *   2. GET /classes (find assigned class)
 *   3. POST /attendance/records/bulk (mark 30 students at once)
 *
 * Run:
 *   k6 run k6/scenarios/attendance-marking.js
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
const classesDuration = new Trend('attendance_classes_duration', true);
const bulkDuration = new Trend('attendance_bulk_duration', true);
const attendanceErrors = new Rate('attendance_error_rate');

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------
export const options = {
  stages: [
    { duration: '15s', target: 10 },
    { duration: '2m', target: 10 },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    attendance_bulk_duration: ['p(95)<3000'],   // bulk p95 < 3s
    attendance_classes_duration: ['p(95)<2000'],
    attendance_error_rate: ['rate<0.05'],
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
      attendanceErrors.add(true);
      fail('Teacher login failed');
      return;
    }

    token = auth.accessToken;
    attendanceErrors.add(false);
  });

  if (!token) return;

  thinkTime(0.5, 1);

  let classId = null;

  // Step 2: Get classes
  group('Get Classes', () => {
    const res = http.get(`${BASE_URL}/classes`, {
      headers: authHeaders(token),
      tags: { name: 'GET /classes' },
    });

    classesDuration.add(res.timings.duration);
    attendanceErrors.add(res.status !== 200);

    check(res, {
      'classes returns 200': (r) => r.status === 200,
    });

    if (res.status === 200) {
      try {
        const body = JSON.parse(res.body);
        // Support both array and paginated { data: [...] } responses
        const classes = Array.isArray(body) ? body : body.data || [];
        if (classes.length > 0) {
          classId = classes[0].id;
        }
      } catch {
        // parse error — leave classId null
      }
    }
  });

  thinkTime(1, 2);

  // Step 3: Bulk attendance marking for 30 students
  group('Bulk Attendance Marking', () => {
    // Generate 30 mock student attendance entries
    const today = new Date().toISOString().split('T')[0];
    const entries = [];
    for (let i = 0; i < 30; i++) {
      entries.push({
        student_id: randomUUID(),
        date: today,
        status: ['present', 'present', 'present', 'absent', 'late'][
          Math.floor(Math.random() * 5)
        ],
        class_id: classId || randomUUID(),
      });
    }

    const payload = JSON.stringify({
      records: entries,
      idempotency_key: randomUUID(),
    });

    const res = http.post(`${BASE_URL}/attendance/records/bulk`, payload, {
      headers: authHeaders(token),
      tags: { name: 'POST /attendance/records/bulk' },
    });

    bulkDuration.add(res.timings.duration);

    // Accept 2xx or 4xx (validation) — only 5xx counts as infra error
    const isServerError = res.status >= 500;
    attendanceErrors.add(isServerError);

    check(res, {
      'bulk attendance does not 5xx': (r) => r.status < 500,
      'bulk attendance response < 3s': (r) => r.timings.duration < 3000,
    });
  });

  thinkTime(2, 4);
}
