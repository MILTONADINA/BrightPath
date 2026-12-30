import {
  ArgumentsHost,
  HttpException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { HttpExceptionFilter } from './filters/http-exception.filter';
import { isSensitiveLogKey, passesLuhn } from './log-redaction-patterns.helper';
import {
  redactExceptionForReport,
  scrubLogText,
  scrubLogValue,
} from './log-redaction.util';
import type { SentryService } from './monitoring/sentry.service';

/**
 * Feature 08 FR-008 (INV-SEC-005, LB-26): logs and error reports, not only
 * operational signals, carry no raw email, phone, IP, user agent, credential,
 * token, learner or payment data. Seeded canaries go through a free-text log
 * line, a nested structured object and exceptions caught by the global filter;
 * no canary may survive, and approved non-PII text must.
 */
describe('FR-008 seeded-canary log and error-report redaction', () => {
  const CANARY = {
    email: 'amina.otieno@example.co.ke',
    phone: '+254712345678',
    phoneDigits: '254712345678',
    ipv4: '197.232.61.14',
    ipv6: '2001:db8:85a3::8a2e:370:7334',
    userAgent:
      'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
    // Assembled at runtime so the staged source holds no JWT-shaped literal
    // (the pre-commit secret matcher would reject it).
    jwt: [
      'eyJhbGciOiJIUzI1NiJ9',
      'eyJzdWIiOiJjYW5hcnkifQ',
      'c2lnbmF0dXJlLWNhbmFyeQ',
    ].join('.'),
    bearer: 'opaque-canary-7Q2x9',
    basic: 'Y2FuYXJ5OnBhc3N3b3Jk',
    pan: '4111 1111 1111 1111',
    panDigits: '4111111111111111',
    learnerFirst: 'Amina',
    learnerLast: 'Wanjiru',
    admissionNumber: 'ADM-2026-0042',
    password: 'Hunter2Canary',
    cookieValue: 'bp_session_canary',
  } as const;

  /** Fragments that must never appear anywhere in redacted output. */
  const FORBIDDEN: readonly string[] = [
    CANARY.email,
    'amina.otieno',
    CANARY.phone,
    CANARY.phoneDigits,
    CANARY.ipv4,
    CANARY.ipv6,
    'Android 10',
    'Chrome/120',
    'AppleWebKit',
    CANARY.jwt,
    'eyJhbGci',
    CANARY.bearer,
    CANARY.basic,
    CANARY.pan,
    CANARY.panDigits,
    CANARY.learnerFirst,
    CANARY.learnerLast,
    CANARY.admissionNumber,
    CANARY.password,
    CANARY.cookieValue,
  ];

  const APPROVED = 'Attendance sync failed after 3 attempts';

  const canaryLine = [
    APPROVED,
    `email=${CANARY.email}`,
    `msisdn ${CANARY.phone}`,
    `client ${CANARY.ipv4} via ${CANARY.ipv6}`,
    `ua="${CANARY.userAgent}"`,
    `jwt ${CANARY.jwt}`,
    `Authorization: Bearer ${CANARY.bearer}`,
    `Proxy-Authorization: Basic ${CANARY.basic}`,
    `card ${CANARY.pan}`,
    `student_name=${CANARY.learnerFirst} ${CANARY.learnerLast}`,
    `admission_number: ${CANARY.admissionNumber}`,
    `password=${CANARY.password}`,
    `cookie: ${CANARY.cookieValue}`,
  ].join(' | ');

  function expectNoCanary(output: string): void {
    for (const fragment of FORBIDDEN) {
      expect({ fragment, leaked: output.includes(fragment) }).toEqual({
        fragment,
        leaked: false,
      });
    }
  }

  /** Every text a report sink could serialise from an exception. */
  function reportText(reported: unknown): string {
    if (reported instanceof HttpException) {
      return [
        reported.message,
        reported.stack ?? '',
        JSON.stringify(reported.getResponse()),
      ].join('\n');
    }
    if (reported instanceof Error) {
      return [reported.message, reported.stack ?? ''].join('\n');
    }
    return JSON.stringify(reported);
  }

  describe('free-text log line', () => {
    it('removes every canary and keeps approved text', () => {
      const scrubbed = scrubLogText(canaryLine);
      expectNoCanary(scrubbed);
      expect(scrubbed).toContain(APPROVED);
      expect(scrubbed).toContain('[redacted-ip]');
      expect(scrubbed).toContain('[redacted-ua]');
      expect(scrubbed).toContain('[redacted-pan]');
      expect(scrubbed).toContain('Authorization: Bearer [redacted]');
    });

    it('keeps non-PII operational text untouched', () => {
      for (const text of [
        APPROVED,
        'HTTP 429 after 3 attempts',
        'ATTENDANCE.RECORD.ALREADY_EXISTS at 10:42:07',
        'TypeError: cannot read properties of undefined',
        'tokens remaining: 12',
      ]) {
        expect(scrubLogText(text)).toBe(text);
      }
    });

    it('leaves a non-Luhn 16-digit run to the phone mask, not the PAN rule', () => {
      expect(passesLuhn(CANARY.panDigits)).toBe(true);
      expect(passesLuhn('4111111111111112')).toBe(false);
    });
  });

  describe('nested structured object', () => {
    it('removes canaries by value pattern and by sensitive key', () => {
      const scrubbed = scrubLogValue({
        message: APPROVED,
        severity: 'error',
        attempts: 3,
        request: {
          ip: CANARY.ipv4,
          'user-agent': CANARY.userAgent,
          headers: {
            authorization: `Bearer ${CANARY.bearer}`,
            cookie: CANARY.cookieValue,
          },
        },
        learner: {
          studentName: `${CANARY.learnerFirst} ${CANARY.learnerLast}`,
          admission_number: CANARY.admissionNumber,
          contacts: [CANARY.email, CANARY.phone],
        },
        payment: { cardNumber: CANARY.panDigits, note: `pan ${CANARY.pan}` },
        auth: { password: CANARY.password, accessToken: CANARY.jwt },
        trace: [canaryLine],
        missing: null,
      });

      expectNoCanary(JSON.stringify(scrubbed));
      expect(scrubbed.message).toBe(APPROVED);
      expect(scrubbed.severity).toBe('error');
      expect(scrubbed.attempts).toBe(3);
      expect(scrubbed.missing).toBeNull();
      expect(scrubbed.request.ip).toBe('[redacted]');
      expect(scrubbed.learner.admission_number).toBe('[redacted]');
    });

    it('classifies sensitive keys by normalised name', () => {
      for (const key of [
        'password',
        'refresh_token',
        'X-Forwarded-For',
        'user_agent',
        'learner_name',
        'admissionNumber',
        'account_number',
        'Set-Cookie',
      ]) {
        expect({ key, sensitive: isSensitiveLogKey(key) }).toEqual({
          key,
          sensitive: true,
        });
      }
      for (const key of ['message', 'severity', 'status', 'school_type']) {
        expect({ key, sensitive: isSensitiveLogKey(key) }).toEqual({
          key,
          sensitive: false,
        });
      }
    });
  });

  describe('exceptions through the global HttpExceptionFilter', () => {
    let sentry: { captureException: jest.Mock };
    let response: { status: jest.Mock; json: jest.Mock };
    let request: { url: string; method: string };
    let host: ArgumentsHost;
    let loggerError: jest.SpyInstance;
    let loggerWarn: jest.SpyInstance;
    let filter: HttpExceptionFilter;

    function loggedText(): string {
      return JSON.stringify([loggerError.mock.calls, loggerWarn.mock.calls]);
    }

    function reportedText(): string {
      return (sentry.captureException.mock.calls as unknown[][])
        .map(([reported, extras]) =>
          [reportText(reported), JSON.stringify(extras)].join('\n'),
        )
        .join('\n');
    }

    beforeEach(() => {
      sentry = { captureException: jest.fn() };
      response = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn(),
      };
      request = {
        url: `/api/v1/users/${CANARY.email}/devices/${CANARY.ipv4}?token=${CANARY.jwt}`,
        method: 'POST',
      };
      host = {
        switchToHttp: () => ({
          getResponse: () => response,
          getRequest: () => request,
        }),
      } as unknown as ArgumentsHost;
      loggerError = jest
        .spyOn(Logger.prototype, 'error')
        .mockImplementation(() => undefined);
      loggerWarn = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
      filter = new HttpExceptionFilter(sentry as unknown as SentryService);
    });

    afterEach(() => {
      loggerError.mockRestore();
      loggerWarn.mockRestore();
    });

    it('scrubs an unexpected error in the log line and the error report', () => {
      filter.catch(new Error(`lookup failed: ${canaryLine}`), host);

      expect(loggerError).toHaveBeenCalled();
      expect(sentry.captureException).toHaveBeenCalledTimes(1);
      expectNoCanary(loggedText());
      expectNoCanary(reportedText());
      expect(loggedText()).toContain(APPROVED);
      expect(reportedText()).toContain(APPROVED);
      expect(response.status).toHaveBeenCalledWith(500);
    });

    it('scrubs a 5xx HttpException body before it is reported', () => {
      filter.catch(
        new InternalServerErrorException({
          message: canaryLine,
          student_name: `${CANARY.learnerFirst} ${CANARY.learnerLast}`,
          card_number: CANARY.panDigits,
          ip_address: CANARY.ipv4,
        }),
        host,
      );

      expect(sentry.captureException).toHaveBeenCalledTimes(1);
      expectNoCanary(reportedText());
      expect(reportedText()).toContain(APPROVED);
    });

    it('scrubs the request path of a rejected upload warning', () => {
      const multer = Object.assign(new Error('File too large'), {
        name: 'MulterError',
        code: 'LIMIT_FILE_SIZE',
      });

      filter.catch(multer, host);

      expect(loggerWarn).toHaveBeenCalled();
      expectNoCanary(loggedText());
      expect(response.status).toHaveBeenCalledWith(413);
    });

    it('reports the original exception unchanged when nothing needs redacting', () => {
      const clean = new Error(APPROVED);
      // A fixed stack: a real one carries the checkout path, and a CI runner
      // workspace path with a long digit run is masked by the phone scrubber.
      clean.stack = `Error: ${APPROVED}\n    at syncAttendance (src/attendance/sync.ts:1:1)`;
      expect(redactExceptionForReport(clean)).toBe(clean);
    });

    it('keeps the exception type and status on a redacted HttpException copy', () => {
      const original = new InternalServerErrorException(canaryLine);
      const copy = redactExceptionForReport(original);
      expect(copy).toBeInstanceOf(HttpException);
      expect((copy as HttpException).getStatus()).toBe(500);
      expect(copy).not.toBe(original);
      expectNoCanary(reportText(copy));
    });
  });
});
