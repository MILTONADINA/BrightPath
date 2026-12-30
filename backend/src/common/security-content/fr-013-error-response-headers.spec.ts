import {
  ArgumentsHost,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import {
  HeaderPolicy,
  ObservedResponse,
  evaluateResponseHeaders,
} from './header-policy.helper';

function host(headers: Record<string, string>) {
  const response = {
    statusCode: 200,
    headersSent: false,
    setHeader: jest.fn((k: string, v: string) => {
      headers[k.toLowerCase()] = v;
    }),
    status: jest.fn(function (this: { statusCode: number }, s: number) {
      this.statusCode = s;
      return this;
    }),
    json: jest.fn(),
  };
  const request = {
    method: 'GET',
    path: '/api/v1/students/1',
    url: '/api/v1/students/1?token=secret',
    headers: {},
  };
  const h = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;
  return { h, response };
}

const API_POLICY: HeaderPolicy = {
  surface: 'api',
  environment: 'production',
  firstPartyOrigins: [],
  approvedProviderOrigins: [],
  requireCsp: false,
  hstsPreloadApproved: false,
  allowViolationReporting: false,
};

describe('FR-013 HttpExceptionFilter error responses', () => {
  const OLD_ENV = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = OLD_ENV;
  });

  it('error responses carry no-store cache control, nosniff and the typed envelope without stack or internal paths', () => {
    process.env.NODE_ENV = 'production';
    // A handler that set a cacheable header before failing must not leak it.
    const headers: Record<string, string> = {
      'cache-control': 'public, max-age=600',
    };
    const { h, response } = host(headers);
    const boom = new Error(
      'ENOENT /var/task/backend/dist/secret.js at Object.<anonymous>',
    );
    new HttpExceptionFilter().catch(boom, h);

    expect(response.status).toHaveBeenCalledWith(500);
    expect(headers['cache-control']).toMatch(/\bno-store\b/);
    expect(headers['x-content-type-options']).toBe('nosniff');
    const body = response.json.mock.calls[0][0];
    expect(body).toMatchObject({
      success: false,
      data: null,
      error: { code: 'INTERNAL_SERVER_ERROR' },
    });
    const text = JSON.stringify(body);
    expect(text).not.toMatch(/\/var\/task|secret\.js|at Object|stack/);
    expect(text).not.toContain('token=secret');
  });

  it.each([
    [new NotFoundException(), 404, 'client_error'],
    [
      new BadRequestException({ message: 'Validation failed', errors: [] }),
      400,
      'client_error',
    ],
  ] as const)(
    'a %p response passes the API header policy for its kind',
    (exception, status, kind) => {
      const headers: Record<string, string> = {
        'strict-transport-security': 'max-age=86400; includeSubDomains',
        'x-frame-options': 'DENY',
        'referrer-policy': 'strict-origin-when-cross-origin',
      };
      const { h, response } = host(headers);
      new HttpExceptionFilter().catch(exception, h);
      expect(response.status).toHaveBeenCalledWith(status);
      const observed: ObservedResponse = {
        url: '/api/v1/x',
        status,
        kind,
        sensitive: true,
        headers,
      };
      expect(evaluateResponseHeaders(observed, API_POLICY)).toEqual({
        outcome: 'pass',
      });
    },
  );

  it('does not touch headers that were already sent', () => {
    const headers: Record<string, string> = {};
    const { h, response } = host(headers);
    response.headersSent = true;
    new HttpExceptionFilter().catch(new NotFoundException(), h);
    expect(response.setHeader).not.toHaveBeenCalled();
  });
});
