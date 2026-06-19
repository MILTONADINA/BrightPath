/**
 * k6 Scenario: Health Check — Smoke Test
 *
 * Verifies the /api/v1/health endpoint is responsive.
 * Use as a quick sanity check before running heavier scenarios.
 *
 * Run:
 *   k6 run k6/scenarios/health.js
 *   k6 run -e BASE_URL=https://brightpath-backend-delta.vercel.app/api/v1 k6/scenarios/health.js
 */

import http from 'k6/http';
import { check, group } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import { BASE_URL, COMMON_HEADERS } from '../config.js';

// ---------------------------------------------------------------------------
// Custom Metrics
// ---------------------------------------------------------------------------
const healthDuration = new Trend('health_request_duration', true);
const healthErrors = new Rate('health_error_rate');

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------
export const options = {
  stages: [
    { duration: '10s', target: 5 },   // ramp up to 5 VUs
    { duration: '30s', target: 5 },   // sustain
    { duration: '10s', target: 0 },   // ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],      // p95 < 500ms
    health_error_rate: ['rate<0.01'],      // error rate < 1%
    health_request_duration: ['p(95)<500'],
  },
};

// ---------------------------------------------------------------------------
// Default Function
// ---------------------------------------------------------------------------
export default function () {
  group('Health Check', () => {
    // Basic health
    const healthRes = http.get(`${BASE_URL}/health`, {
      headers: COMMON_HEADERS,
      tags: { name: 'GET /health' },
    });

    healthDuration.add(healthRes.timings.duration);
    healthErrors.add(healthRes.status !== 200);

    check(healthRes, {
      'health status is 200': (r) => r.status === 200,
      'response has status ok': (r) => {
        try {
          return JSON.parse(r.body).status === 'ok';
        } catch {
          return false;
        }
      },
      'response time < 500ms': (r) => r.timings.duration < 500,
    });

    // Detailed health
    const detailedRes = http.get(`${BASE_URL}/health/detailed`, {
      headers: COMMON_HEADERS,
      tags: { name: 'GET /health/detailed' },
    });

    check(detailedRes, {
      'detailed health status is 200': (r) => r.status === 200,
      'detailed health is healthy or degraded': (r) => {
        try {
          const body = JSON.parse(r.body);
          return body.status === 'healthy' || body.status === 'degraded';
        } catch {
          return false;
        }
      },
    });
  });
}
