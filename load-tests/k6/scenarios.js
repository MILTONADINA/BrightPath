// Business-transaction scenarios for the BrightPath load harness. Each exported
// function is one virtual-user iteration of a real journey against the real API
// (/api/v1, Supabase-JWT auth). They are referenced by name (`exec`) from the
// per-profile scenario map in main.js.

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Trend, Counter } from 'k6/metrics';
import { api, authHeaders, THINK_S } from './config.js';

// Custom business metrics (these feed the per-scenario SLO thresholds).
const tBrowse = new Trend('trend_students_browse', true);
const tSync = new Trend('trend_attendance_sync', true);
const tGrades = new Trend('trend_grades_read', true);
const syncConflicts = new Counter('sync_conflicts_409');

function uuid() {
  // RFC-4122 v4 without crypto (k6 init/runtime safe).
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// ── Public health — infra smoke, no auth (use to validate the harness/target) ─
export function health() {
  const res = http.get(api('/health'), { tags: { scenario: 'health' } });
  check(res, {
    'health 200': (r) => r.status === 200,
    'health ok body': (r) => (r.body || '').includes('ok'),
  });
  sleep(THINK_S);
}

// ── Browse students — the dominant read path (paginated list → detail) ───────
export function studentsBrowse() {
  const headers = authHeaders();
  group('students:list+detail', () => {
    const page = (Math.floor(Math.random() * 20) + 1).toString();
    const list = http.get(api(`/students?page=${page}&limit=25`), {
      headers,
      tags: { scenario: 'students', op: 'list' },
    });
    tBrowse.add(list.timings.duration);
    const ok = check(list, {
      'students list 200': (r) => r.status === 200,
      'students list paginated': (r) => {
        if (r.status !== 200) return false;
        try {
          const b = r.json();
          return Array.isArray(b.data || b.items || b);
        } catch {
          return false;
        }
      },
    });
    // Drill into a returned student ~half the time.
    if (ok && Math.random() < 0.5) {
      try {
        const arr = list.json('data') || list.json('items') || list.json();
        const first = Array.isArray(arr) && arr[0];
        if (first && first.id) {
          const detail = http.get(api(`/students/${first.id}`), {
            headers,
            tags: { scenario: 'students', op: 'detail' },
          });
          check(detail, { 'student detail 200': (r) => r.status === 200 });
        }
      } catch {
        // tolerate shape differences across environments
      }
    }
  });
  sleep(THINK_S);
}

// ── Mark attendance offline → sync push — the highest-frequency write ────────
// Mirrors the native app's offline replay (POST /sync/record/attendance_records
// with a client-generated UUID + optional _base_updated_at for conflict detect).
export function attendanceSync() {
  const headers = authHeaders();
  const classId = __ENV.CLASS_ID || uuid(); // seed a real class id for 2xx
  const payload = JSON.stringify({
    id: uuid(),
    class_id: classId,
    date: new Date().toISOString().slice(0, 10),
    status: 'submitted',
    notes: 'load-test mark',
  });
  const res = http.post(api('/sync/record/attendance_records'), payload, {
    headers,
    tags: { scenario: 'attendance', op: 'sync_push' },
  });
  tSync.add(res.timings.duration);
  if (res.status === 409) syncConflicts.add(1);
  check(res, {
    // 2xx = applied, 409 = legit last-write-wins conflict, 400 = unseeded FK in
    // a throwaway target. 401/403/5xx are the real failures.
    'attendance sync handled': (r) => [200, 201, 400, 409].includes(r.status),
    'attendance not auth-broken': (r) => r.status !== 401 && r.status !== 403,
    'attendance not 5xx': (r) => r.status < 500,
  });
  sleep(THINK_S);
}

// ── Read grades — student/parent quick-access path ───────────────────────────
export function gradesRead() {
  const headers = authHeaders();
  const res = http.get(api('/grades?page=1&limit=25'), {
    headers,
    tags: { scenario: 'grades', op: 'list' },
  });
  tGrades.add(res.timings.duration);
  check(res, {
    'grades 2xx/empty': (r) => r.status === 200 || r.status === 204,
    'grades not 5xx': (r) => r.status < 500,
  });
  sleep(THINK_S);
}

// ── Finance: list outstanding invoices — admin/portal read ───────────────────
export function invoicesBrowse() {
  const headers = authHeaders();
  const res = http.get(api('/finance/invoices?page=1&limit=25'), {
    headers,
    tags: { scenario: 'invoices', op: 'list' },
  });
  check(res, {
    'invoices 2xx': (r) => r.status === 200 || r.status === 204,
    'invoices not 5xx': (r) => r.status < 500,
  });
  sleep(THINK_S);
}

// ── Mixed realistic traffic — weighted blend of the journeys above ───────────
// Weights model a school day: lots of attendance + grade reads, fewer admin
// reads. Tune with -e MIX=attendance:50,grades:25,students:15,invoices:10
function parseMix() {
  const def = { attendance: 50, grades: 25, students: 15, invoices: 10 };
  if (!__ENV.MIX) return def;
  const out = {};
  for (const part of __ENV.MIX.split(',')) {
    const [k, v] = part.split(':');
    if (k && v) out[k.trim()] = Number(v);
  }
  return Object.keys(out).length ? out : def;
}
const MIX = parseMix();
const MIX_TOTAL = Object.values(MIX).reduce((a, b) => a + b, 0);

export function mixedTraffic() {
  let roll = Math.random() * MIX_TOTAL;
  for (const [name, weight] of Object.entries(MIX)) {
    roll -= weight;
    if (roll <= 0) {
      if (name === 'attendance') return attendanceSync();
      if (name === 'grades') return gradesRead();
      if (name === 'students') return studentsBrowse();
      if (name === 'invoices') return invoicesBrowse();
    }
  }
  return gradesRead();
}
