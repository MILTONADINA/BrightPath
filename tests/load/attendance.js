import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '1m', target: 50 },   // Ramp to 50 teachers
    { duration: '3m', target: 100 },  // Hold at 100 teachers
    { duration: '1m', target: 0 },    // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<3000'], // 95% < 3s
    http_req_failed: ['rate<0.02'],    // <2% failures
  },
};

const BASE_URL = __ENV.API_URL || 'http://localhost:5173';
const API_TOKEN = __ENV.API_TOKEN || '';

export default function() {
  const classId = 'class-1';
  const date = new Date().toISOString().split('T')[0];
  
  // Create attendance record
  const attendancePayload = JSON.stringify({
    class_id: classId,
    date,
    marked_by: `teacher-${__VU}`,
    status: 'submitted',
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${API_TOKEN}`,
    },
  };

  const createRes = http.post(
    `${BASE_URL}/api/attendance`,
    attendancePayload,
    params
  );

  check(createRes, {
    'attendance created': (r) => r.status === 201,
    'response time < 3s': (r) => r.timings.duration < 3000,
  });

  if (createRes.status === 201) {
    const attendanceId = JSON.parse(createRes.body).id;

    // Mark students present/absent
    for (let i = 0; i < 30; i++) {
      const entryPayload = JSON.stringify({
        attendance_record_id: attendanceId,
        student_id: `student-${i}`,
        status: Math.random() > 0.1 ? 'present' : 'absent',
      });

      http.post(
        `${BASE_URL}/api/attendance/entries`,
        entryPayload,
        params
      );
    }
  }

  sleep(5); // Teachers take time between classes
}
