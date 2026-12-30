import { UnauthorizedException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Response } from 'express';
import { ErrorCode } from './errors/error-codes';
import { errorContractFields } from './filters/error-envelope.helper';

export const MACHINE_REFUSAL_CODE = ErrorCode.AUTH_MACHINE_REFUSED;
export function machineRefused(): UnauthorizedException {
  return new UnauthorizedException({
    code: MACHINE_REFUSAL_CODE,
    message: 'Unauthorized',
  });
}

/** Fixed-size, registered refusal. No path, method, input or credential category. */
export function answerMachineRefusal(response: Response): string {
  const correlationId = randomUUID();
  const contract = errorContractFields(
    MACHINE_REFUSAL_CODE,
    401,
    correlationId,
  );
  response.setHeader('X-Request-Id', correlationId);
  response.setHeader(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, proxy-revalidate',
  );
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.status(401).json({
    success: false,
    data: null,
    error: {
      code: MACHINE_REFUSAL_CODE,
      message: 'Unauthorized',
      ...contract,
      request_id: correlationId,
    },
  });
  return correlationId;
}
