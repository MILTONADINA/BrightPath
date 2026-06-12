/**
 * k6 Scenario: Authentication Flow
 *
 * Tests the full auth cycle:
 *   1. Login (obtain JWT)
 *   2. Access a protected endpoint with the token
 *
 * Run:
 *   k6 run k6/scenarios/auth-flow.js
 *   k6 run -e BASE_URL=https://brightpath-backend-delta.vercel.app/api/v1 \
 *          -e SUPABASE_URL=https://xyz.supabase.co \
 *          -e SUPABASE_ANON_KEY=eyJ... \
 *          k6/scenarios/auth-flow.js
 */

import http from 'k6/http';
import { check, group, fail } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import { BASE_URL, TEST_USERS, authHeaders, login, thinkTime } from '../config.js';

// ---------------------------------------------------------------------------
// Custom Metrics
// ---------------------------------------------------------------------------
const loginDuration = new Trend('auth_login_duration', true);
const meDuration = new Trend('auth_me_duration', true);
const authErrors = new Rate('auth_error_rate');

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------
export const options = {
  stages: [
    { duration: '15s', target: 10 },
    { duration: '1m', target: 10 },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'],   // p95 < 2s
    auth_error_rate: ['rate<0.05'],      // error rate < 5%
    auth_login_duration: ['p(95)<2000'],
    auth_me_duration: ['p(95)<1000'],
  },
};

// ---------------------------------------------------------------------------
// Setup — login once per VU is handled in default function for realism
// ---------------------------------------------------------------------------

export default function () {
  let token = null;

  // Step 1: Login
  group('Login', () => {
    const start = Date.now();
    const auth = login(TEST_USERS.admin.email, TEST_USERS.admin.password);
    loginDuration.add(Date.now() - start);

    if (!auth.accessToken) {
      authErrors.add(true);
      fail('Login failed — no access token received');
      return;
    }

    authErrors.add(false);
    token = auth.accessToken;

    check(auth, {
      'login returned access token': (a) => !!a.accessToken,
    });
  });

  if (!token) return;

  thinkTime(0.5, 1.5);

  // Step 2: Access protected endpoint (auth identity / roles)
  group('Get Current User', () => {
    const res = http.get(`${BASE_URL}/auth/roles`, {
      headers: authHeaders(token),
      tags: { name: 'GET /auth/roles' },
    });

    meDuration.add(res.timings.duration);
    authErrors.add(res.status !== 200);

    check(res, {
      'roles endpoint returns 200': (r) => r.status === 200,
      'response time < 1s': (r) => r.timings.duration < 1000,
    });
  });

  thinkTime(1, 3);
}
