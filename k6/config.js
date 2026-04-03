/**
 * k6 Load Testing — Shared Configuration
 *
 * Provides base URL, test credentials, common headers,
 * and authentication helpers used across all scenarios.
 */

// ---------------------------------------------------------------------------
// Base URL
// ---------------------------------------------------------------------------
// Override with: k6 run -e BASE_URL=https://... scenario.js
export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000/api/v1';

// ---------------------------------------------------------------------------
// Test User Credentials
// ---------------------------------------------------------------------------
// These are test/seed accounts. NEVER use real credentials here.
// Override with environment variables for CI or staging runs.
export const TEST_USERS = {
  teacher: {
    email: __ENV.TEACHER_EMAIL || 'teacher@test.brightpath.school',
    password: __ENV.TEACHER_PASSWORD || 'Test1234!',
  },
  admin: {
    email: __ENV.ADMIN_EMAIL || 'admin@test.brightpath.school',
    password: __ENV.ADMIN_PASSWORD || 'Test1234!',
  },
  parent: {
    email: __ENV.PARENT_EMAIL || 'parent@test.brightpath.school',
    password: __ENV.PARENT_PASSWORD || 'Test1234!',
  },
};

// ---------------------------------------------------------------------------
// Common Headers
// ---------------------------------------------------------------------------
export const COMMON_HEADERS = {
  'Content-Type': 'application/json',
  Accept: 'application/json',
};

/**
 * Build an Authorization header object from a JWT token.
 */
export function authHeaders(token) {
  return Object.assign({}, COMMON_HEADERS, {
    Authorization: `Bearer ${token}`,
  });
}

// ---------------------------------------------------------------------------
// Supabase Auth Helper
// ---------------------------------------------------------------------------
// BrightPath uses Supabase Auth — login goes through the Supabase REST API,
// not through the NestJS backend. This helper returns a JWT access token.
import http from 'k6/http';

const SUPABASE_URL = __ENV.SUPABASE_URL || 'https://your-project.supabase.co';
const SUPABASE_ANON_KEY = __ENV.SUPABASE_ANON_KEY || 'your-anon-key';

/**
 * Authenticate via Supabase GoTrue and return { accessToken, refreshToken }.
 * Falls back to a direct backend login endpoint if SUPABASE_URL is not configured.
 */
export function login(email, password) {
  // Strategy 1: Supabase Auth (production-like)
  if (__ENV.SUPABASE_URL && __ENV.SUPABASE_ANON_KEY) {
    const res = http.post(
      `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
      JSON.stringify({ email, password }),
      {
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
        },
        tags: { name: 'auth_login' },
      },
    );

    if (res.status === 200) {
      const body = JSON.parse(res.body);
      return {
        accessToken: body.access_token,
        refreshToken: body.refresh_token,
      };
    }

    console.warn(`Supabase login failed (${res.status}): ${res.body}`);
    return { accessToken: null, refreshToken: null };
  }

  // Strategy 2: Direct backend login endpoint (local dev / mock)
  const res = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email, password }),
    {
      headers: COMMON_HEADERS,
      tags: { name: 'auth_login' },
    },
  );

  if (res.status === 200 || res.status === 201) {
    const body = JSON.parse(res.body);
    return {
      accessToken: body.access_token || body.accessToken || body.token,
      refreshToken: body.refresh_token || body.refreshToken || null,
    };
  }

  console.warn(`Backend login failed (${res.status}): ${res.body}`);
  return { accessToken: null, refreshToken: null };
}

// ---------------------------------------------------------------------------
// Utility: generate a random UUID-v4-like string (for idempotency keys, etc.)
// ---------------------------------------------------------------------------
export function randomUUID() {
  const hex = '0123456789abcdef';
  let uuid = '';
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) {
      uuid += '-';
    } else if (i === 14) {
      uuid += '4';
    } else {
      uuid += hex[Math.floor(Math.random() * 16)];
    }
  }
  return uuid;
}

// ---------------------------------------------------------------------------
// Utility: sleep between min and max seconds (think time)
// ---------------------------------------------------------------------------
import { sleep } from 'k6';

export function thinkTime(minSec, maxSec) {
  const duration = minSec + Math.random() * (maxSec - minSec);
  sleep(duration);
}
