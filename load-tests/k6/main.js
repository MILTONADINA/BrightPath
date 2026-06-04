// BrightPath load-test entry point.
//
//   k6 run main.js -e PROFILE=smoke   -e SCENARIO=health
//   k6 run main.js -e PROFILE=load    -e SCENARIO=mix    -e BASE_URL=https://staging... -e TOKEN_FILE=./tokens.txt
//   k6 run main.js -e PROFILE=stress  -e SCENARIO=attendance
//
// PROFILE  = smoke | load | stress | soak | spike | breakpoint   (load shape)
// SCENARIO = health | students | attendance | grades | invoices | mix  (journey)
//
// One file drives every combination so CI and ad-hoc runs stay identical. See
// ../README.md for the 1B-user capacity model and distributed execution.

import { THRESHOLDS, assertNotProd, BASE_URL, TOKENS } from './config.js';
import {
  health,
  studentsBrowse,
  attendanceSync,
  gradesRead,
  invoicesBrowse,
  mixedTraffic,
} from './scenarios.js';

// Re-export the iteration functions so k6 can resolve them by `exec` name.
export {
  health,
  studentsBrowse,
  attendanceSync,
  gradesRead,
  invoicesBrowse,
  mixedTraffic,
};

assertNotProd(); // hard-stop in init if BASE_URL is production and !ALLOW_PROD

const PROFILE = (__ENV.PROFILE || 'smoke').toLowerCase();
const SCENARIO = (__ENV.SCENARIO || 'health').toLowerCase();

// Map a friendly scenario name to its exported iteration function.
const EXEC_BY_SCENARIO = {
  health: 'health',
  students: 'studentsBrowse',
  attendance: 'attendanceSync',
  grades: 'gradesRead',
  invoices: 'invoicesBrowse',
  mix: 'mixedTraffic',
};
const exec = EXEC_BY_SCENARIO[SCENARIO] || 'health';

// ── Load profiles ───────────────────────────────────────────────────────────
// Each returns a k6 scenario executor config. PEAK is the target concurrency /
// arrival rate for this run; at 1B-user scale you shard PEAK across N k6 nodes
// (see README). Override the headline number with -e PEAK_VUS / -e PEAK_RPS.
const PEAK_VUS = Number(__ENV.PEAK_VUS || 200);
const PEAK_RPS = Number(__ENV.PEAK_RPS || 500);

function profile() {
  switch (PROFILE) {
    // 1 VU / ~30s — proves the harness + target + auth before spending money.
    case 'smoke':
      return {
        executor: 'constant-vus',
        vus: Number(__ENV.PEAK_VUS || 1),
        duration: __ENV.DURATION || '30s',
        exec,
      };

    // Closed model: ramp to expected concurrency, hold, ramp down.
    case 'load':
      return {
        executor: 'ramping-vus',
        startVUs: 0,
        stages: [
          { duration: '2m', target: PEAK_VUS },
          { duration: __ENV.HOLD || '10m', target: PEAK_VUS },
          { duration: '2m', target: 0 },
        ],
        gracefulRampDown: '30s',
        exec,
      };

    // Open model: push arrival rate beyond normal to find the knee. Arrival-rate
    // executors keep firing requests even as the server slows (true stress).
    case 'stress':
      return {
        executor: 'ramping-arrival-rate',
        startRate: Math.ceil(PEAK_RPS * 0.1),
        timeUnit: '1s',
        preAllocatedVUs: PEAK_VUS,
        maxVUs: PEAK_VUS * 10,
        stages: [
          { duration: '2m', target: Math.ceil(PEAK_RPS * 0.5) },
          { duration: '5m', target: PEAK_RPS },
          { duration: '5m', target: PEAK_RPS * 2 },
          { duration: '3m', target: 0 },
        ],
        exec,
      };

    // Sustained normal load for a long window — surfaces leaks / pool exhaustion.
    case 'soak':
      return {
        executor: 'constant-vus',
        vus: PEAK_VUS,
        duration: __ENV.DURATION || '2h',
        exec,
      };

    // Sudden surge (e.g. 8am attendance rush) then drop — tests autoscaling.
    case 'spike':
      return {
        executor: 'ramping-arrival-rate',
        startRate: Math.ceil(PEAK_RPS * 0.05),
        timeUnit: '1s',
        preAllocatedVUs: PEAK_VUS,
        maxVUs: PEAK_VUS * 20,
        stages: [
          { duration: '1m', target: Math.ceil(PEAK_RPS * 0.1) },
          { duration: '30s', target: PEAK_RPS * 3 }, // surge
          { duration: '3m', target: PEAK_RPS * 3 },
          { duration: '30s', target: Math.ceil(PEAK_RPS * 0.1) },
          { duration: '2m', target: Math.ceil(PEAK_RPS * 0.1) },
        ],
        exec,
      };

    // Ramp until thresholds break — discovers the per-node breaking point so you
    // can compute how many nodes a real 1B-user peak needs.
    case 'breakpoint':
      return {
        executor: 'ramping-arrival-rate',
        startRate: 10,
        timeUnit: '1s',
        preAllocatedVUs: PEAK_VUS,
        maxVUs: PEAK_VUS * 50,
        stages: [{ duration: __ENV.DURATION || '30m', target: PEAK_RPS * 20 }],
        exec,
      };

    default:
      throw new Error(`Unknown PROFILE "${PROFILE}"`);
  }
}

// Breakpoint runs are *meant* to drive failure, so they keep only the SLO
// thresholds; every other profile adds an abort gate that kills a doomed run
// early (`abortOnFail`) to save cloud spend.
const thresholds =
  PROFILE === 'breakpoint'
    ? THRESHOLDS
    : {
        ...THRESHOLDS,
        http_req_failed: [
          { threshold: 'rate<0.25', abortOnFail: true, delayAbortEval: '1m' },
        ],
      };

export const options = {
  scenarios: { [`${SCENARIO}_${PROFILE}`]: profile() },
  thresholds,
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
  // Keep bodies by default — health/students checks parse them. Opt into
  // discarding for pure-throughput runs (status-only scenarios) to save memory
  // at high VU counts: -e DISCARD_BODIES=1.
  discardResponseBodies: __ENV.DISCARD_BODIES === '1',
};

export function setup() {
  const needsAuth = SCENARIO !== 'health';
  // eslint-disable-next-line no-console
  console.log(
    `[BrightPath load] profile=${PROFILE} scenario=${SCENARIO} ` +
      `target=${BASE_URL} tokens=${TOKENS.length}` +
      (needsAuth && TOKENS.length === 0
        ? '  ⚠ no tokens — authed requests will fail fast'
        : ''),
  );
  return { startedAt: new Date().toISOString() };
}
