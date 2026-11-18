/**
 * Feature 25 test support: run one exception through the real
 * HttpExceptionFilter and classify the serialized body the way a generated
 * client does. Used only by the feature 25 anchor specs.
 */
import type { ArgumentsHost } from '@nestjs/common';
import { classifyClientAnswer } from '../graph-native-offline-journeys-policy-helper';
import { HttpExceptionFilter } from './http-exception.filter';

export interface FilteredError {
  readonly status: number;
  readonly body: { error: Record<string, unknown> };
  readonly raw: string;
}

export function filterException(
  exception: unknown,
  path = '/api/v1/sync/attendance_records',
): FilteredError {
  let status = 0;
  let payload: unknown = null;
  const response = {
    status: (code: number) => {
      status = code;
      return {
        json: (body: unknown) => {
          payload = body;
        },
      };
    },
    setHeader: () => undefined,
  };
  const request = { path, url: path, method: 'POST', headers: {} };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  } as unknown as ArgumentsHost;
  new HttpExceptionFilter().catch(exception, host);
  return {
    status,
    body: payload as FilteredError['body'],
    raw: JSON.stringify(payload),
  };
}

export function classifyFiltered(filtered: FilteredError) {
  return classifyClientAnswer(
    {
      status: filtered.status,
      contentType: 'application/json',
      body: filtered.raw,
      byteLength: filtered.raw.length,
    },
    64 * 1024,
  );
}
