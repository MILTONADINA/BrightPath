/**
 * k6 Scenario: Finance Dashboard — Read-Heavy Workflow
 *
 * Simulates an admin loading the finance dashboard:
 *   1. Login as admin
 *   2. GET /finance/payments (list)
 *   3. GET /finance/invoices (list)
 *   4. GET /finance/stats (payment methods breakdown)
 *
 * Run:
 *   k6 run k6/scenarios/finance-dashboard.js
 */

import http from 'k6/http';
import { check, group, fail } from 'k6';
import { Rate, Trend } from 'k6/metrics';
import { BASE_URL, TEST_USERS, authHeaders, login, thinkTime } from '../config.js';

// ---------------------------------------------------------------------------
// Custom Metrics
// ---------------------------------------------------------------------------
const paymentsDuration = new Trend('finance_payments_duration', true);
const invoicesDuration = new Trend('finance_invoices_duration', true);
const statsDuration = new Trend('finance_stats_duration', true);
const financeErrors = new Rate('finance_error_rate');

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
    finance_payments_duration: ['p(95)<2000'],
    finance_invoices_duration: ['p(95)<2000'],
    finance_stats_duration: ['p(95)<2000'],
    finance_error_rate: ['rate<0.05'],
  },
};

// ---------------------------------------------------------------------------
// Default Function
// ---------------------------------------------------------------------------
export default function () {
  let token = null;

  // Step 1: Login as admin
  group('Admin Login', () => {
    const auth = login(TEST_USERS.admin.email, TEST_USERS.admin.password);

    if (!auth.accessToken) {
      financeErrors.add(true);
      fail('Admin login failed');
      return;
    }

    token = auth.accessToken;
    financeErrors.add(false);
  });

  if (!token) return;

  thinkTime(0.5, 1);

  // Step 2: Get payments list
  group('Get Payments', () => {
    const res = http.get(`${BASE_URL}/finance/payments?page=1&limit=20`, {
      headers: authHeaders(token),
      tags: { name: 'GET /finance/payments' },
    });

    paymentsDuration.add(res.timings.duration);
    financeErrors.add(res.status >= 500);

    check(res, {
      'payments returns 2xx or 4xx': (r) => r.status < 500,
      'payments response < 2s': (r) => r.timings.duration < 2000,
    });
  });

  thinkTime(1, 2);

  // Step 3: Get invoices list
  group('Get Invoices', () => {
    const res = http.get(`${BASE_URL}/finance/invoices?page=1&limit=20`, {
      headers: authHeaders(token),
      tags: { name: 'GET /finance/invoices' },
    });

    invoicesDuration.add(res.timings.duration);
    financeErrors.add(res.status >= 500);

    check(res, {
      'invoices returns 2xx or 4xx': (r) => r.status < 500,
      'invoices response < 2s': (r) => r.timings.duration < 2000,
    });
  });

  thinkTime(1, 2);

  // Step 4: Get finance stats / payment methods breakdown
  group('Get Finance Stats', () => {
    const res = http.get(`${BASE_URL}/finance/stats`, {
      headers: authHeaders(token),
      tags: { name: 'GET /finance/stats' },
    });

    statsDuration.add(res.timings.duration);
    financeErrors.add(res.status >= 500);

    check(res, {
      'stats returns 2xx or 4xx': (r) => r.status < 500,
      'stats response < 2s': (r) => r.timings.duration < 2000,
    });
  });

  // Also fetch the summary endpoint
  group('Get Finance Summary', () => {
    const res = http.get(`${BASE_URL}/finance/summary`, {
      headers: authHeaders(token),
      tags: { name: 'GET /finance/summary' },
    });

    financeErrors.add(res.status >= 500);

    check(res, {
      'summary returns 2xx or 4xx': (r) => r.status < 500,
    });
  });

  thinkTime(2, 4);
}
