import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '1m', target: 50 },
    { duration: '3m', target: 100 },
    { duration: '1m', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'],
    http_req_failed: ['rate<0.05'],
  },
};

const BASE_URL = __ENV.API_URL || 'http://localhost:5173';
const API_TOKEN = __ENV.API_TOKEN || '';

export default function() {
  const studentId = `student-${Math.floor(Math.random() * 1000)}`;
  const invoiceId = `invoice-${studentId}`;
  
  // Initiate M-Pesa payment
  const paymentPayload = JSON.stringify({
    invoice_id: invoiceId,
    student_id: studentId,
    amount: 50000, // KES 50,000
    phone_number: '254712345678',
    payment_method: 'mpesa',
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${API_TOKEN}`,
    },
  };

  const res = http.post(
    `${BASE_URL}/api/payments/initiate`,
    paymentPayload,
    params
  );

  check(res, {
    'payment initiated': (r) => r.status === 200 || r.status === 201,
    'has transaction ID': (r) => {
      try {
        const body = JSON.parse(r.body);
        return body.transactionId !== undefined;
      } catch (e) {
        return false;
      }
    },
    'response time < 2s': (r) => r.timings.duration < 2000,
  });

  sleep(2);
}
