import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

// Custom metrics
const errorRate = new Rate('errors');

export const options = {
  stages: [
    { duration: '2m', target: 100 },   // Ramp up to 100 users
    { duration: '5m', target: 500 },   // Stay at 500 users  
    { duration: '2m', target: 1000 },  // Spike to 1000 users
    { duration: '3m', target: 1000 },  // Hold at 1000
    { duration: '2m', target: 0 },     // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<5000'], // 95% of requests < 5s
    http_req_failed: ['rate<0.05'],    // <5% failures
    errors: ['rate<0.1'],              // <10% errors
  },
};

const BASE_URL = __ENV.API_URL || 'http://localhost:5173';
const API_TOKEN = __ENV.API_TOKEN || '';

export default function() {
  const studentId = `student-${__VU}-${__ITER}`;
  
  // Simulate student enrollment
  const enrollmentPayload = JSON.stringify({
    student_id: studentId,
    class_id: 'class-1',
    academic_year_id: 'year-2024',
    enrollment_date: new Date().toISOString(),
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${API_TOKEN}`,
    },
  };

  const res = http.post(`${BASE_URL}/api/enrollments`, enrollmentPayload, params);

  const success = check(res, {
    'status is 201': (r) => r.status === 201,
    'response time OK': (r) => r.timings.duration < 5000,
    'has enrollment ID': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.id !== undefined;
      } catch (e) {
        return false;
      }
    },
  });

  errorRate.add(!success);

  sleep(1); // Think time between requests
}

export function handleSummary(data) {
  return {
    'load-test-results.json': JSON.stringify(data),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}

function textSummary(data, options) {
  const indent = options.indent || '';
  const enableColors = options.enableColors || false;
  
  let summary = `\n${indent}Load Test Summary\n${indent}================\n\n`;
  
  summary += `${indent}Requests: ${data.metrics.http_reqs.values.count}\n`;
  summary += `${indent}Duration: ${data.state.testRunDurationMs / 1000}s\n`;
  summary += `${indent}Success Rate: ${((1 - data.metrics.http_req_failed.values.rate) * 100).toFixed(2)}%\n`;
  summary += `${indent}P95 Response: ${data.metrics.http_req_duration.values['p(95)']}ms\n`;
  
  return summary;
}
